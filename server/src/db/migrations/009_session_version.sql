-- Every login JWT carries the user's token_version (claim "tv").
-- Resetting the password increments it, so every JWT issued before the reset
-- stops working: every device the user was logged in on is signed out.
ALTER TABLE users ADD COLUMN token_version integer NOT NULL DEFAULT 0;
