import mongoose, { type Document, Schema } from "mongoose";

export type ContactType = "vip" | "known" | "blocklist";

export interface IContact extends Document {
  userId: string;
  phoneNumber: string;
  name: string;
  type: ContactType;
  notes: string;
}

const ContactSchema = new Schema<IContact>(
  {
    userId: { type: String, required: true, index: true },
    phoneNumber: { type: String, required: true },
    name: { type: String, required: true },
    type: { type: String, enum: ["vip", "known", "blocklist"], default: "known" },
    notes: { type: String, default: "" },
  },
  { timestamps: true }
);

ContactSchema.index({ userId: 1, phoneNumber: 1 }, { unique: true });

export const Contact = mongoose.model<IContact>("Contact", ContactSchema);
