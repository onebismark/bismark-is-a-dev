import { Resend } from "resend";

const resend = new Resend(process.env.RESEND_API_KEY);

const TOPIC_LABELS = {
  "web-development": "Web Development",
  "photography": "Photography & Design",
  "collaboration": "Collaboration",
  "web-app": "Web Application / Site",
  "web-utility": "Browser Utility / Tool",
  "design": "Flyer & Digital Design",
  "other": "Other"
};

function looksLikeGibberish(text) {
  const trimmed = text.trim();
  return /^[a-z0-9]{15,}$/i.test(trimmed) || (!/\s/.test(trimmed) && trimmed.length > 24);
}

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const body = req.body && typeof req.body === "object" ? req.body : {};

  if (String(body.website || "").trim()) {
    return res.status(200).json({ ok: true, id: "filtered" });
  }

  const source = body.source === "contact-company" ? "contact-company" : "contact";
  const name = String(body.name || "").trim();
  const email = String(body.email || "").trim();
  const company = String(body.company || "").trim();
  const rawSubject = String(body.subject || "").trim();
  const message = String(body.message || "").trim();

  if (!name || !email || !message || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return res.status(400).json({ error: "Please enter a valid name, email address, and message." });
  }

  if (source === "contact-company" && !rawSubject) {
    return res.status(400).json({ error: "Please select a service type." });
  }

  if (looksLikeGibberish(message)) {
    return res.status(400).json({ error: "Please enter a clear message." });
  }

  const hasTopic = Boolean(rawSubject);
  const topicLabel = hasTopic ? (TOPIC_LABELS[rawSubject] || rawSubject) : "";

  const mailSubject =
    source === "contact-company"
      ? `[Markmix Brief] ${name} — ${topicLabel}`
      : hasTopic
        ? `[${topicLabel}] ${name}`
        : `New Message from ${name}`;

  const text = [
    `Page: https://lordbismark.me/${source}`,
    `Name / Org: ${name}`,
    `Email: ${email}`,
    ...(company && company !== name ? [`Organization: ${company}`] : []),
    ...(hasTopic ? [`Topic / Service: ${topicLabel}`] : []),
    "",
    message
  ].join("\n");

  const { data, error } = await resend.emails.send({
    from: "Markmix Digital <hello@lordbismark.me>",
    to: ["iamlordbismark@gmail.com"],
    replyTo: email,
    subject: mailSubject,
    text
  });

  if (error) {
    return res.status(502).json({ error: "Failed to send message." });
  }

  return res.status(200).json({ ok: true, id: data?.id });
}
