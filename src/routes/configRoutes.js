const express = require("express");
const { isDeletePasscodeConfigured } = require("../services/deleteAuthorization");

const router = express.Router();

router.get("/", (req, res) => {
  res.json({
    deleteRequiresPasscode: isDeletePasscodeConfigured()
  });
});

module.exports = router;
