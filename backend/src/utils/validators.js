const sanitizeText = (value, maxLength = 500) => {
  if (typeof value !== "string") return "";
  return value.replace(/[<>]/g, "").trim().slice(0, maxLength);
};

const isValidEmail = (email) => {
  if (typeof email !== "string") return false;
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
};

const isNonEmpty = (value) => {
  return typeof value === "string" && value.trim().length > 0;
};

module.exports = {
  sanitizeText,
  isValidEmail,
  isNonEmpty,
};
