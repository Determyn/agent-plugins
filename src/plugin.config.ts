import { defineConfig } from "../generator/config-types.ts"

export default defineConfig({
  name: "determyn",
  displayName: "Determyn",
  version: "0.1.2",
  preview: true,
  description:
    "Work your Determyn CRM from your AI agent: a morning brief, meeting prep and logging calls with follow-ups. Reads run freely; every write is shown first and waits for your yes. Email is drafted, never sent.",
  antigravityDescription:
    "Your Determyn CRM in your agent: morning brief, meeting prep and call logging. Every write waits for your yes; email is drafted, never sent.",
  registryDescription:
    "Determyn CRM for AI agents: accounts, deals, tasks, meetings and email drafts, with OAuth sign-in.",
  openai: {
    shortDescription: "Your CRM, inside your agent",
    longDescription:
      "Determyn brings your CRM into the agent you already use. Ask for your morning brief, prepare for a meeting with the account, the deal and the people in the room, or log a call with its follow-up tasks. Reads run freely. Every change is shown to you first and waits for your yes, and email is only ever drafted for you to send from Determyn. You sign in with your Determyn account, and the agent sees only what you can see in the app.",
    developerName: "Determyn",
    category: "Business & Operations",
    capabilities: ["Interactive", "Read", "Write"],
    defaultPrompts: [
      "Give me my morning brief",
      "Prep me for my next meeting",
      "Log my last call and set a follow-up",
    ],
    onboardingSkill: "onboarding",
  },
  suggestedPrompts: [
    "Give me my morning brief",
    "Prep me for my next meeting",
    "Log my last call and set a follow-up",
  ],
  author: {
    name: "Determyn",
    email: "support@determyn.com",
    url: "https://determyn.com",
  },
  homepage: "https://determyn.com",
  repository: { owner: "Determyn", name: "agent-plugins", branch: "main" },
  license: "Apache-2.0",
  keywords: ["crm", "sales", "pipeline", "revops", "meeting-prep", "determyn"],
  links: {
    website: "https://determyn.com",
    documentation: "https://github.com/Determyn/agent-plugins#readme",
    support: "https://determyn.com/support",
    privacyPolicy: "https://determyn.com/privacy",
    termsOfService: "https://determyn.com/terms",
    securityEmail: "security@determyn.com",
  },
  mcp: {
    serverName: "determyn",
    url: "https://mcp.determyn.com/mcp",
    registryName: "com.determyn/crm",
  },
  brand: { color: "#4B177E", icon: "src/assets/icon.png" },
  marketplace: {
    name: "determyn",
    displayName: "Determyn",
    description: "Determyn's plugin for AI agents (preview).",
    claudeCategory: "sales",
  },
  skills: [
    {
      name: "determyn",
      displayName: "Determyn",
      shortDescription: "Connection, routing and the write rules",
      explicitOnly: false,
      writes: "none",
      references: ["rules", "tools", "data-model", "stages", "today-rules"],
      geminiCommand: false,
    },
    {
      name: "onboarding",
      displayName: "Set up Determyn",
      shortDescription: "Set up Determyn for you",
      explicitOnly: true,
      writes: "none",
      references: ["rules", "stages"],
      geminiCommand: true,
    },
    {
      name: "daily-brief",
      displayName: "Daily brief",
      shortDescription: "Your morning brief from Determyn",
      explicitOnly: false,
      writes: "none",
      references: ["rules", "today-rules", "stages"],
      geminiCommand: true,
    },
    {
      name: "meeting-prep",
      displayName: "Meeting prep",
      shortDescription: "Prep for a meeting with Determyn context",
      explicitOnly: false,
      writes: "none",
      references: ["rules", "data-model", "stages"],
      geminiCommand: true,
    },
    {
      name: "log-activity",
      displayName: "Log activity",
      shortDescription: "Log a call and its follow-ups, confirmed first",
      explicitOnly: false,
      writes: "confirmed",
      references: ["rules", "data-model", "stages"],
      geminiCommand: true,
    },
  ],
})
