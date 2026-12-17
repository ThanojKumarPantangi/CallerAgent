import { Router } from "express";
import { z } from "zod";
import { Contact } from "../db/models/Contact.js";
import { requireApiKey } from "../middleware/auth.js";

const contactBodySchema = z.object({
  phoneNumber: z.string().regex(/^\+[1-9]\d{6,14}$/, "Must be E.164 format"),
  name: z.string().min(1).max(100),
  type: z.enum(["vip", "known", "blocklist"]).default("known"),
  notes: z.string().max(300).default(""),
});

export const contactsRouter = Router();
contactsRouter.use(requireApiKey);

contactsRouter.get("/", async (_req, res) => {
  const contacts = await Contact.find().sort({ name: 1 }).lean();
  res.json({ contacts });
});

contactsRouter.post("/", async (req, res) => {
  const parsed = contactBodySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.flatten() });
    return;
  }

  const contact = await Contact.findOneAndUpdate(
    { phoneNumber: parsed.data.phoneNumber },
    parsed.data,
    { upsert: true, new: true }
  );
  res.status(201).json({ contact });
});

contactsRouter.delete("/:phoneNumber", async (req, res) => {
  const deleted = await Contact.findOneAndDelete({ phoneNumber: req.params.phoneNumber }).lean();
  if (!deleted) {
    res.status(404).json({ error: "Contact not found" });
    return;
  }
  res.status(204).send();
});
