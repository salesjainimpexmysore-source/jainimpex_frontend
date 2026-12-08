import React from 'react';

const PrivacyPolicy = () => {
  return (
    <div className="min-h-screen bg-gray-50 py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-4xl mx-auto bg-white rounded-xl shadow-sm p-8 sm:p-12">
        <h1 className="text-3xl font-bold text-gray-900 mb-2">Privacy Policy</h1>
        <p className="text-sm text-gray-500 mb-8">Last Updated: June 23, 2026</p>

        <div className="space-y-6 text-gray-700 text-sm leading-relaxed">
          <section>
            <h2 className="text-xl font-semibold text-gray-900 mb-3">1. Introduction</h2>
            <p>
              Jain Impex Group ("we," "our," or "us") operates the Jain Impex Sales mobile application 
              and the CRM web portal. This Privacy Policy explains how we collect, use, disclose, and 
              safeguard your information when you use our applications.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-semibold text-gray-900 mb-3">2. Information We Collect</h2>
            <p className="mb-2">We collect information that you provide directly to us:</p>
            <ul className="list-disc pl-6 space-y-1">
              <li><strong>Account Information:</strong> Name, email address, phone number, username, and password when you create an account.</li>
              <li><strong>Business Information:</strong> Company name, dealer code, GST number, PAN number, address, and other business-related details.</li>
              <li><strong>Transaction Data:</strong> Orders, invoices, payments, and ledger entries created through the platform.</li>
              <li><strong>Location Data:</strong> GPS location for sales executives during working hours for route tracking and attendance purposes (only when the app is in use).</li>
              <li><strong>Device Information:</strong> Device type, operating system, and app version for troubleshooting.</li>
            </ul>
          </section>

          <section>
            <h2 className="text-xl font-semibold text-gray-900 mb-3">3. How We Use Your Information</h2>
            <ul className="list-disc pl-6 space-y-1">
              <li>To provide and maintain our services</li>
              <li>To process orders, invoices, and payments</li>
              <li>To track sales executive routes and attendance</li>
              <li>To send notifications about orders, payments, and deliveries</li>
              <li>To generate business reports and analytics</li>
              <li>To improve our services and user experience</li>
              <li>To communicate with you about your account</li>
            </ul>
          </section>

          <section>
            <h2 className="text-xl font-semibold text-gray-900 mb-3">4. Data Sharing</h2>
            <p>
              We do not sell, trade, or rent your personal information to third parties. Your data is 
              shared only within your organization (between authorized users of your company's CRM) 
              and with service providers necessary to operate the platform (cloud hosting, push notifications).
            </p>
          </section>

          <section>
            <h2 className="text-xl font-semibold text-gray-900 mb-3">5. Data Security</h2>
            <p>
              We implement appropriate security measures to protect your information, including 
              encrypted data transmission (HTTPS/SSL), secure password hashing, JWT-based authentication, 
              and role-based access controls. However, no method of transmission over the internet is 
              100% secure.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-semibold text-gray-900 mb-3">6. Data Retention</h2>
            <p>
              We retain your data for as long as your account is active or as needed to provide services. 
              Business transaction data (invoices, payments, ledgers) is retained as per Indian accounting 
              regulations (minimum 8 years). You may request deletion of your account by contacting the 
              system administrator.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-semibold text-gray-900 mb-3">7. Location Data</h2>
            <p>
              The Sales Executive App collects location data to enable route tracking, attendance marking, 
              and delivery monitoring. Location is collected only during active use of the app and when 
              the user has granted location permissions. You can disable location access through your 
              device settings at any time.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-semibold text-gray-900 mb-3">8. Push Notifications</h2>
            <p>
              We use Firebase Cloud Messaging to send push notifications about new orders, payment 
              reminders, and delivery updates. You can opt out of notifications through your device settings.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-semibold text-gray-900 mb-3">9. Your Rights</h2>
            <ul className="list-disc pl-6 space-y-1">
              <li>Access the personal data we hold about you</li>
              <li>Request correction of inaccurate data</li>
              <li>Request deletion of your account (subject to legal retention requirements)</li>
              <li>Withdraw consent for location tracking</li>
              <li>Opt out of push notifications</li>
            </ul>
          </section>

          <section>
            <h2 className="text-xl font-semibold text-gray-900 mb-3">10. Children's Privacy</h2>
            <p>
              Our services are not intended for individuals under 18 years of age. We do not knowingly 
              collect personal information from children.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-semibold text-gray-900 mb-3">11. Changes to This Policy</h2>
            <p>
              We may update this Privacy Policy from time to time. We will notify you of any changes 
              by posting the new Privacy Policy on this page and updating the "Last Updated" date.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-semibold text-gray-900 mb-3">12. Contact Us</h2>
            <p>If you have questions about this Privacy Policy, please contact us at:</p>
            <div className="mt-2 p-4 bg-gray-50 rounded-lg">
              <p><strong>Jain Impex Group</strong></p>
              <p>Mysore, Karnataka, India</p>
              <p>Email: support@jainimpex.com</p>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};

export default PrivacyPolicy;
