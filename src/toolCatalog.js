const TOOL_CATALOG = [
  {
    name: "COMPOSIO_SEARCH_WEB",
    toolkit: "composio",
    action: "search_web",
    risk: "read",
    description: "Search the web and return cited results.",
    keywords: ["search", "web", "research", "sources", "lookup", "recent"],
    requiredArgs: ["query"],
    requiresConnectedAccount: false
  },
  {
    name: "GITHUB_CREATE_ISSUE",
    toolkit: "github",
    action: "create_issue",
    risk: "write",
    description: "Create a GitHub issue in a target repository.",
    keywords: ["github", "issue", "bug", "repo", "ticket"],
    requiredArgs: ["repo", "title", "body"],
    requiresConnectedAccount: true
  },
  {
    name: "GMAIL_SEND_EMAIL",
    toolkit: "gmail",
    action: "send_email",
    risk: "external-send",
    description: "Send an email from the connected Gmail account.",
    keywords: ["gmail", "email", "send", "follow-up", "client"],
    requiredArgs: ["to", "subject", "body"],
    requiresConnectedAccount: true
  },
  {
    name: "SLACK_SEND_MESSAGE",
    toolkit: "slack",
    action: "send_message",
    risk: "external-send",
    description: "Send a Slack message to a channel.",
    keywords: ["slack", "message", "channel", "notify"],
    requiredArgs: ["channel", "text"],
    requiresConnectedAccount: true
  },
  {
    name: "CRM_DELETE_LEAD",
    toolkit: "crm",
    action: "delete_lead",
    risk: "destructive",
    description: "Delete a lead from a CRM.",
    keywords: ["delete", "remove", "lead", "crm"],
    requiredArgs: ["leadId"],
    requiresConnectedAccount: true
  }
];

export { TOOL_CATALOG };
