const { Resend } = require("resend");
const env = require("../config/env");

let resendClient = null;
if (env.resendApiKey) {
  resendClient = new Resend(env.resendApiKey);
}

const sendContactNotification = async ({ name, email, subject, message }) => {
  if (!resendClient || !env.adminNotificationEmail) {
    return { sent: false, reason: "Resend not configured" };
  }

  try {
    await resendClient.emails.send({
      from: "Zain Sons Arms <onboarding@resend.dev>",
      to: env.adminNotificationEmail,
      subject: `New Contact Inquiry: ${subject}`,
      text: [
        "You received a new contact message from Zain Sons Arms website.",
        "",
        `Name: ${name}`,
        `Email: ${email}`,
        `Subject: ${subject}`,
        "",
        "Message:",
        message,
      ].join("\n"),
    });
    return { sent: true };
  } catch (err) {
    console.error("[Email] Failed to send contact notification");
    return { sent: false, reason: "Delivery failed" };
  }
};

module.exports = {
  sendContactNotification,
};
