import mongoose, { type Document, Schema } from "mongoose";

export type ContactType = "vip" | "known" | "blocklist";

export interface IContact extends Document {
  phoneNumber: string;
  name: string;
  type: ContactType;
  notes: string;
}

const ContactSchema = new Schema<IContact>(
  {
    phoneNumber: { type: String, required: true, unique: true, index: true },
    name: { type: String, required: true },
    type: { type: String, enum: ["vip", "known", "blocklist"], default: "known" },
    notes: { type: String, default: "" },
  },
  { timestamps: true }
);

export const Contact = mongoose.model<IContact>("Contact", ContactSchema);
