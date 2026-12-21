import { existsSync, readFileSync, writeFileSync } from "fs";
import { resolve } from "path";
import { describe, expect, it } from "vitest";
import calm from "../calm";
import type { SkinSource } from "../types";

const TARGET = resolve(__dirname, "../../../../kilist-api/src/api/emails/layout/calmTokens.json");

const tokensOf = ({ colors, actions, panel, shape }: SkinSource) => ({
  colors: {
    ground: colors.ground,
    onGround: colors.onGround,
    accent: colors.accent,
    muted: colors.muted,
    raised: colors.raised,
    paper: colors.paper,
    onPaper: colors.onPaper,
    alert: colors.alert,
    onAlert: colors.onAlert,
  },
  primary: actions.primary,
  panelLine: panel.line,
  panelRadius: panel.radius,
  radius: shape.radius,
  border: shape.border,
});

const emailTokens = () => ({ calm: tokensOf(calm) });

describe("email tokens", () => {
  it.runIf(existsSync(resolve(TARGET, "..")))("are in sync with the calm design", () => {
    const current = `${JSON.stringify(emailTokens(), null, 2)}\n`;
    if (process.env.WRITE_EMAIL_TOKENS) writeFileSync(TARGET, current);
    expect(existsSync(TARGET) ? readFileSync(TARGET, "utf8") : "").toBe(current);
  });
});
