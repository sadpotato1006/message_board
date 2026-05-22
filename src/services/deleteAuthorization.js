const crypto = require("crypto");

const DELETE_PASSCODE_HEADER = "x-delete-passcode";

function isDeletePasscodeConfigured() {
  return getDeletePasscode() !== "";
}

function verifyDeletePasscode(value) {
  const expectedPasscode = getDeletePasscode();

  if (!expectedPasscode) {
    return true;
  }

  const providedPasscode = String(value || "");
  const expectedBuffer = Buffer.from(expectedPasscode);
  const providedBuffer = Buffer.from(providedPasscode);

  if (expectedBuffer.length !== providedBuffer.length) {
    return false;
  }

  return crypto.timingSafeEqual(expectedBuffer, providedBuffer);
}

function getDeletePasscode() {
  return String(process.env.DELETE_PASSCODE || "").trim();
}

module.exports = {
  DELETE_PASSCODE_HEADER,
  isDeletePasscodeConfigured,
  verifyDeletePasscode
};
