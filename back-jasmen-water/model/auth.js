const mongoose = require("mongoose");
require("mongoose-double")(mongoose);
const {
  ROLES,
  ALL_PERMISSIONS,
  LIMITED_ADMIN_PERMISSIONS,
} = require("../utils/permissions");

const authSchema = mongoose.Schema(
  {
    token: { type: String },
    userName: { type: String, required: true },
    email: { type: String, required: true, unique: true },
    SearchEmail: { type: String, unique: true },
    password: { type: String, required: true },
    // Kept for backward compatibility with existing JWTs / frontend `type`
    isAdmin: { type: Boolean, required: true, default: false },
    // client | admin | superadmin
    role: {
      type: String,
      enum: Object.values(ROLES),
      default: ROLES.CLIENT,
    },
    // Fine-grained permissions for limited admins
    permissions: {
      type: [
        {
          type: String,
          enum: ALL_PERMISSIONS,
        },
      ],
      default: [],
    },
  },
  { timestamps: true }
);

authSchema.pre("validate", function syncRoleFlags(next) {
  if (this.role === ROLES.SUPERADMIN) {
    this.isAdmin = true;
    this.permissions = [...ALL_PERMISSIONS];
  } else if (this.role === ROLES.ADMIN) {
    this.isAdmin = true;
    if (!this.permissions || this.permissions.length === 0) {
      this.permissions = [...LIMITED_ADMIN_PERMISSIONS];
    }
  } else {
    this.role = ROLES.CLIENT;
    this.isAdmin = false;
    this.permissions = [];
  }
  next();
});

module.exports = mongoose.model("Auth", authSchema);
