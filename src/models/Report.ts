import mongoose, { Schema, type InferSchemaType } from "mongoose";
import {
  EMERGENCY_CATEGORIES,
  REPORT_STATUSES,
  URGENCY_LEVELS,
} from "@/lib/validation/schemas";

const ReportSchema = new Schema(
  {
    reportId: { type: String, required: true, unique: true, index: true },
    consentToSave: { type: Boolean, required: true, default: false },
    inputText: { type: String, default: "" },
    detectedLanguage: {
      type: String,
      enum: ["en", "hi", "hinglish", "te", "tenglish"],
      default: "en",
    },
    transcript: { type: String, default: null },
    analysis: { type: Schema.Types.Mixed, required: true },
    categories: {
      type: [String],
      enum: EMERGENCY_CATEGORIES,
      index: true,
    },
    urgency: {
      type: String,
      enum: URGENCY_LEVELS,
      required: true,
      index: true,
    },
    urgencyFloor: {
      type: String,
      enum: URGENCY_LEVELS,
      required: true,
    },
    sourceMode: {
      type: String,
      enum: ["gemini", "gemini_fallback", "rules_fallback"],
      required: true,
    },
    location: {
      type: {
        type: String,
        enum: ["Point"],
      },
      coordinates: {
        type: [Number],
      },
    },
    locationLabel: { type: String, trim: true },
    status: {
      type: String,
      enum: REPORT_STATUSES,
      default: "new",
      index: true,
    },
    verificationNotes: { type: String, default: "" },
    possibleDuplicateOf: { type: String, default: null },
    media: {
      images: [
        {
          mimeType: { type: String },
          dataUrl: { type: String },
        },
      ],
      audio: {
        mimeType: { type: String },
        dataUrl: { type: String },
      },
    },
    expiresAt: {
      type: Date,
      required: true,
      index: { expireAfterSeconds: 0 },
    },
  },
  { timestamps: true }
);

ReportSchema.index({ location: "2dsphere" }, { sparse: true });
ReportSchema.index({ createdAt: -1 });

export type ReportDocument = InferSchemaType<typeof ReportSchema>;

export const ReportModel =
  mongoose.models.Report || mongoose.model("Report", ReportSchema);
