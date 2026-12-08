import React, { useState } from "react";
import FaceCapture from "./FaceCapture";
import { Camera, CheckCircle } from "lucide-react";

/**
 * Test component to verify face capture functionality
 * This can be used to test the face capture system independently
 */
const FaceRecognitionTest = () => {
  const [showCapture, setShowCapture] = useState(false);
  const [capturedImage, setCapturedImage] = useState(null);
  const [capturedFile, setCapturedFile] = useState(null);

  const handleCapture = (file, preview) => {
    setCapturedFile(file);
    setCapturedImage(preview);
    setShowCapture(false);
    console.log("Captured file:", file);
    console.log("File size:", file.size, "bytes");
    console.log("File type:", file.type);
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 p-6">
      <div className="max-w-4xl mx-auto">
        <div className="bg-white rounded-2xl shadow-lg p-8">
          <h1 className="text-3xl font-bold text-gray-800 mb-2">
            Face Recognition Test
          </h1>
          <p className="text-gray-600 mb-8">
            Test the face capture functionality before using in production
          </p>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Capture Section */}
            <div className="space-y-4">
              <h2 className="text-xl font-semibold text-gray-800">
                Capture Face
              </h2>
              <button
                onClick={() => setShowCapture(true)}
                className="w-full bg-blue-500 hover:bg-blue-600 text-white py-3 px-4 rounded-lg transition-colors flex items-center justify-center"
              >
                <Camera className="w-5 h-5 mr-2" />
                Open Camera
              </button>

              {capturedFile && (
                <div className="bg-green-50 border border-green-200 rounded-lg p-4">
                  <div className="flex items-center text-green-800 mb-2">
                    <CheckCircle className="w-5 h-5 mr-2" />
                    <span className="font-semibold">Image Captured!</span>
                  </div>
                  <div className="text-sm text-green-700 space-y-1">
                    <p>File name: {capturedFile.name}</p>
                    <p>File size: {(capturedFile.size / 1024).toFixed(2)} KB</p>
                    <p>File type: {capturedFile.type}</p>
                  </div>
                </div>
              )}
            </div>

            {/* Preview Section */}
            <div className="space-y-4">
              <h2 className="text-xl font-semibold text-gray-800">Preview</h2>
              <div className="border-2 border-dashed border-gray-300 rounded-lg p-4 min-h-[300px] flex items-center justify-center">
                {capturedImage ? (
                  <img
                    src={capturedImage}
                    alt="Captured face"
                    className="max-w-full max-h-[400px] rounded-lg"
                  />
                ) : (
                  <div className="text-center text-gray-400">
                    <Camera className="w-16 h-16 mx-auto mb-2" />
                    <p>No image captured yet</p>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Instructions */}
          <div className="mt-8 bg-blue-50 border border-blue-200 rounded-lg p-6">
            <h3 className="text-lg font-semibold text-blue-800 mb-3">
              Testing Instructions
            </h3>
            <ol className="list-decimal list-inside space-y-2 text-blue-700">
              <li>Click "Open Camera" to start the face capture</li>
              <li>Allow camera permissions when prompted</li>
              <li>Position your face in the camera view</li>
              <li>Click "Capture Photo" when ready</li>
              <li>Review the captured image</li>
              <li>Click "Use This Photo" to confirm</li>
              <li>Check the file details displayed</li>
            </ol>
          </div>

          {/* System Check */}
          <div className="mt-6 bg-gray-50 border border-gray-200 rounded-lg p-6">
            <h3 className="text-lg font-semibold text-gray-800 mb-3">
              System Check
            </h3>
            <div className="space-y-2 text-sm">
              <div className="flex items-center">
                <span className="w-40 text-gray-600">Camera Access:</span>
                <span className="text-gray-800">
                  {navigator.mediaDevices ? "✓ Available" : "✗ Not Available"}
                </span>
              </div>
              <div className="flex items-center">
                <span className="w-40 text-gray-600">HTTPS:</span>
                <span className="text-gray-800">
                  {window.location.protocol === "https:"
                    ? "✓ Secure"
                    : "⚠ Not Secure (Camera may not work)"}
                </span>
              </div>
              <div className="flex items-center">
                <span className="w-40 text-gray-600">Browser:</span>
                <span className="text-gray-800">
                  {navigator.userAgent.includes("Chrome")
                    ? "Chrome"
                    : navigator.userAgent.includes("Firefox")
                    ? "Firefox"
                    : navigator.userAgent.includes("Safari")
                    ? "Safari"
                    : navigator.userAgent.includes("Edge")
                    ? "Edge"
                    : "Other"}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Face Capture Modal */}
      {showCapture && (
        <FaceCapture
          onCapture={handleCapture}
          onClose={() => setShowCapture(false)}
          employeeName="Test User"
        />
      )}
    </div>
  );
};

export default FaceRecognitionTest;
