import React, { useRef, useEffect, useState } from "react";
import Webcam from "react-webcam";
import * as faceapi from "face-api.js";
import { Camera, CheckCircle, XCircle, RefreshCw } from "lucide-react";

// Lenient detector options: lower score threshold so a clearly visible face is
// reliably detected (the default 0.5 threshold misses a lot). A smaller input
// size for the live preview keeps it fast.
const liveOptions = () =>
  new faceapi.TinyFaceDetectorOptions({ inputSize: 320, scoreThreshold: 0.3 });
const captureOptions = () =>
  new faceapi.TinyFaceDetectorOptions({ inputSize: 416, scoreThreshold: 0.3 });

// Resolve a promise after `ms`, returning `fallback` — used so heavy face-api
// inference can never hang the UI forever.
const withTimeout = (promise, ms, fallback = null) =>
  Promise.race([
    promise,
    new Promise((resolve) => setTimeout(() => resolve(fallback), ms)),
  ]);

const FaceCapture = ({ onCapture, onClose, employeeName }) => {
  const webcamRef = useRef(null);
  const overlayRef = useRef(null);
  const liveTimer = useRef(null);
  const stableCount = useRef(0);
  const detectingRef = useRef(false);
  const [modelsLoaded, setModelsLoaded] = useState(false);
  const [capturing, setCapturing] = useState(false);
  const [capturedImage, setCapturedImage] = useState(null);
  const [faceDetected, setFaceDetected] = useState(false);
  const [liveFaceDetected, setLiveFaceDetected] = useState(false);
  const [status, setStatus] = useState("Initializing...");
  const [error, setError] = useState(null);
  const [autoCapture, setAutoCapture] = useState(true);

  useEffect(() => {
    loadModels();
    return () => {
      if (liveTimer.current) clearInterval(liveTimer.current);
    };
  }, []);

  // Live face-detection loop on the webcam feed (before capture)
  useEffect(() => {
    if (modelsLoaded && !capturedImage && !error) {
      liveTimer.current = setInterval(runLiveDetection, 700);
    }
    return () => {
      if (liveTimer.current) clearInterval(liveTimer.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [modelsLoaded, capturedImage, error, autoCapture]);

  const loadModels = async () => {
    try {
      setStatus("Loading face detection models...");
      const MODEL_URL = "/models";
      await Promise.all([
        faceapi.nets.tinyFaceDetector.loadFromUri(MODEL_URL),
        faceapi.nets.faceLandmark68Net.loadFromUri(MODEL_URL),
        faceapi.nets.faceRecognitionNet.loadFromUri(MODEL_URL),
      ]);
      setModelsLoaded(true);
      setStatus("Position your face in the frame...");
    } catch (error) {
      console.error("Error loading models:", error);
      setError(
        "Face detection models not available. You can still capture the image."
      );
      setModelsLoaded(true); // Allow capture even without models
      setStatus("Ready to capture (face detection disabled)");
    }
  };

  const getVideoEl = () => {
    const v = webcamRef.current?.video;
    return v && v.readyState === 4 ? v : null;
  };

  // Detect a face on the live video, draw a box, and (optionally) auto-capture
  const runLiveDetection = async () => {
    const video = getVideoEl();
    if (!video || capturing || capturedImage) return;
    if (detectingRef.current) return; // never let detections overlap/stack
    detectingRef.current = true;

    try {
      const detection = await faceapi.detectSingleFace(video, liveOptions());

      const canvas = overlayRef.current;
      if (canvas) {
        const displaySize = {
          width: video.videoWidth,
          height: video.videoHeight,
        };
        faceapi.matchDimensions(canvas, displaySize);
        const ctx = canvas.getContext("2d");
        ctx.clearRect(0, 0, canvas.width, canvas.height);

        if (detection) {
          const resized = faceapi.resizeResults(detection, displaySize);
          const { x, y, width, height } = resized.box;
          ctx.strokeStyle = "#22c55e";
          ctx.lineWidth = 3;
          ctx.strokeRect(x, y, width, height);
        }
      }

      if (detection) {
        setLiveFaceDetected(true);
        setStatus("Face detected — hold still.");
        stableCount.current += 1;
        // Auto-capture once the face has been stable for ~2 frames
        if (autoCapture && stableCount.current >= 2) {
          stableCount.current = 0;
          capturePhoto();
        }
      } else {
        setLiveFaceDetected(false);
        stableCount.current = 0;
        setStatus("No face in frame. Center your face and ensure good light.");
      }
    } catch (e) {
      // Detection errors are non-fatal; keep trying
    } finally {
      detectingRef.current = false;
    }
  };

  // Generate a face descriptor from the captured image (the heavy call).
  // Guarded by a timeout so the UI can never hang indefinitely.
  const generateDescriptor = async (imageSrc) => {
    try {
      const img = await faceapi.fetchImage(imageSrc);
      const detection = await withTimeout(
        faceapi
          .detectSingleFace(img, captureOptions())
          .withFaceLandmarks()
          .withFaceDescriptor(),
        15000, // 15s hard cap
        null
      );
      return detection || null;
    } catch (e) {
      console.warn("Descriptor generation failed:", e?.message);
      return null;
    }
  };

  const capturePhoto = async () => {
    if (!webcamRef.current) return;

    setCapturing(true);
    setStatus("Capturing...");
    if (liveTimer.current) clearInterval(liveTimer.current);

    const imageSrc = webcamRef.current.getScreenshot();
    if (!imageSrc) {
      setError("Failed to capture image");
      setCapturing(false);
      return;
    }
    setCapturedImage(imageSrc);

    // Lightweight check only (no descriptor here) so this returns quickly.
    if (modelsLoaded && !error) {
      setStatus("Checking face...");
      try {
        const img = await faceapi.fetchImage(imageSrc);
        const quick = await withTimeout(
          faceapi.detectSingleFace(img, captureOptions()),
          6000,
          null
        );
        setFaceDetected(!!quick);
        setStatus(
          quick
            ? "✅ Face detected. Click 'Use This Photo'."
            : "No face detected. You can retake or still use this image."
        );
      } catch {
        setStatus("Image captured. Click 'Use This Photo' to continue.");
      }
    } else {
      setStatus("Image captured. Face detection not available.");
    }
    setCapturing(false);
  };

  const retake = () => {
    setCapturedImage(null);
    setFaceDetected(false);
    stableCount.current = 0;
    setStatus("Position your face in the frame...");
  };

  const confirmCapture = async () => {
    if (!capturedImage) return;
    try {
      setCapturing(true);
      setStatus("Processing face data...");
      const response = await fetch(capturedImage);
      const blob = await response.blob();
      const file = new File([blob], `${employeeName || "employee"}_face.jpg`, {
        type: "image/jpeg",
      });

      let faceDescriptor = null;
      if (modelsLoaded && !error) {
        const detection = await generateDescriptor(capturedImage);
        if (detection) {
          faceDescriptor = Array.from(detection.descriptor);
          console.log("✅ Face descriptor generated successfully");
        } else {
          // Don't block registration if descriptor times out / fails —
          // the image is still saved and the embedding can be added later.
          console.warn("Proceeding without face descriptor");
        }
      }

      setCapturing(false);
      onCapture(file, capturedImage, faceDescriptor);
    } catch (error) {
      console.error("Error processing captured image:", error);
      setError("Failed to process captured image");
      setCapturing(false);
    }
  };

  const videoConstraints = {
    width: 640,
    height: 480,
    facingMode: "user",
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl p-6 max-w-2xl w-full mx-auto">
        <div className="flex justify-between items-center mb-4">
          <h3 className="text-xl font-bold text-gray-800">
            Capture Employee Face
          </h3>
          <button
            onClick={onClose}
            className="text-gray-500 hover:text-gray-700 transition-colors"
            disabled={capturing}
          >
            <XCircle className="w-6 h-6" />
          </button>
        </div>

        {employeeName && (
          <div className="mb-4 p-3 bg-blue-50 rounded-lg border border-blue-200">
            <p className="font-semibold text-blue-800">
              Employee: {employeeName}
            </p>
          </div>
        )}

        {error && (
          <div className="mb-4 p-3 bg-yellow-50 border border-yellow-200 rounded-lg">
            <p className="text-yellow-800 text-sm">{error}</p>
          </div>
        )}

        <div
          className="relative bg-gray-200 rounded-lg overflow-hidden mb-4"
          style={{ height: "400px" }}
        >
          {!capturedImage ? (
            <>
              <Webcam
                ref={webcamRef}
                audio={false}
                screenshotFormat="image/jpeg"
                videoConstraints={videoConstraints}
                className="w-full h-full object-cover"
              />
              <canvas
                ref={overlayRef}
                className="absolute top-0 left-0 w-full h-full"
              />
              {/* Live detection indicator */}
              {modelsLoaded && !error && (
                <div
                  className={`absolute top-4 right-4 px-3 py-1 rounded-full flex items-center text-sm font-medium ${
                    liveFaceDetected
                      ? "bg-green-500 text-white"
                      : "bg-gray-700 text-white bg-opacity-70"
                  }`}
                >
                  <CheckCircle className="w-4 h-4 mr-1" />
                  {liveFaceDetected ? "Face Detected" : "No Face"}
                </div>
              )}
            </>
          ) : (
            <img
              src={capturedImage}
              alt="Captured"
              className="w-full h-full object-cover"
            />
          )}

          {capturing && (
            <div className="absolute inset-0 bg-black bg-opacity-50 flex items-center justify-center">
              <div className="text-white text-center">
                <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-white mx-auto mb-2"></div>
                <p>Processing...</p>
              </div>
            </div>
          )}

          {capturedImage && faceDetected && (
            <div className="absolute top-4 right-4 bg-green-500 text-white px-3 py-1 rounded-full flex items-center">
              <CheckCircle className="w-4 h-4 mr-1" />
              Face Detected
            </div>
          )}
        </div>

        <div className="text-center mb-4">
          <p
            className={`font-medium ${
              status.includes("✅") || status.includes("detected")
                ? "text-green-600"
                : status.includes("No face")
                ? "text-yellow-600"
                : "text-gray-600"
            }`}
          >
            {status}
          </p>
        </div>

        {!capturedImage && (
          <label className="flex items-center justify-center gap-2 mb-3 text-sm text-gray-600 cursor-pointer">
            <input
              type="checkbox"
              checked={autoCapture}
              onChange={(e) => setAutoCapture(e.target.checked)}
              className="rounded"
            />
            Auto-capture when a face is detected
          </label>
        )}

        <div className="flex space-x-3">
          {!capturedImage ? (
            <>
              <button
                onClick={capturePhoto}
                disabled={capturing || !modelsLoaded}
                className="flex-1 bg-blue-500 hover:bg-blue-600 disabled:bg-blue-300 text-white py-3 px-4 rounded-lg transition-colors font-medium flex items-center justify-center"
              >
                <Camera className="w-5 h-5 mr-2" />
                {capturing ? "Capturing..." : "Capture Now"}
              </button>
              <button
                onClick={onClose}
                className="flex-1 bg-gray-300 hover:bg-gray-400 text-gray-700 py-3 px-4 rounded-lg transition-colors font-medium"
              >
                Cancel
              </button>
            </>
          ) : (
            <>
              <button
                onClick={retake}
                className="flex-1 bg-gray-300 hover:bg-gray-400 text-gray-700 py-3 px-4 rounded-lg transition-colors font-medium flex items-center justify-center"
              >
                <RefreshCw className="w-5 h-5 mr-2" />
                Retake
              </button>
              <button
                onClick={confirmCapture}
                className="flex-1 bg-green-500 hover:bg-green-600 text-white py-3 px-4 rounded-lg transition-colors font-medium flex items-center justify-center"
              >
                <CheckCircle className="w-5 h-5 mr-2" />
                Use This Photo
              </button>
            </>
          )}
        </div>

        <div className="mt-4 text-sm text-gray-600 text-center space-y-1">
          <p>💡 Tips for best capture:</p>
          <p>• Face the camera directly with good, even lighting</p>
          <p>• Keep your whole face inside the frame</p>
          <p>• Remove masks/sunglasses; a plain background helps</p>
        </div>
      </div>
    </div>
  );
};

export default FaceCapture;
