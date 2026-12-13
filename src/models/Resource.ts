import mongoose, { Schema, type InferSchemaType } from "mongoose";
import { RESOURCE_TAGS } from "@/lib/validation/schemas";

const ResourceSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    nameHi: { type: String, trim: true },
    phone: { type: String, required: true, trim: true },
    tags: {
      type: [String],
      enum: RESOURCE_TAGS,
      required: true,
      index: true,
    },
    coverage: {
      type: String,
      enum: ["national", "state", "district"],
      required: true,
    },
    stateNote: { type: String, trim: true },
    sourceUrl: { type: String, required: true, trim: true },
    lastVerifiedAt: { type: String, required: true },
    status: {
      type: String,
      enum: ["verified", "unverified", "inactive"],
      default: "verified",
      index: true,
    },
    isAdminVerified: { type: Boolean, default: false },
  },
  { timestamps: true }
);

ResourceSchema.index({ phone: 1, name: 1 }, { unique: true });

export type ResourceDocument = InferSchemaType<typeof ResourceSchema>;

export const ResourceModel =
  mongoose.models.Resource || mongoose.model("Resource", ResourceSchema);
