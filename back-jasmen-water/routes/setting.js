const express = require("express");
const {
  addSetting,
  updateSetting,
  getSetting,
} = require("../controller/setting");
const { verfiyPermission } = require("../utils/verfy_user_token/verfy");
const { PERMISSIONS } = require("../utils/permissions");

const router = express.Router();

// Public read — contact page / client UI
router.get("/GetSetting", getSetting);

router.post(
  "/AddSetting",
  verfiyPermission(PERMISSIONS.SETTINGS_WRITE),
  addSetting
);
router.patch(
  "/UpdateSetting/:id",
  verfiyPermission(PERMISSIONS.SETTINGS_WRITE),
  updateSetting
);

module.exports = router;
