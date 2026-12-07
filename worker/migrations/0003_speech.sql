-- Spoken lines for A spasso (Dec 2026): each line is made once by Google Cloud
-- Text-to-Speech and kept here, shared by every account (the same words sound the same).
-- id is the SHA-256 of voice|rate|text; audio is the MP3 as base64, as Google sends it.
CREATE TABLE speech (
  id TEXT PRIMARY KEY,
  audio TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
