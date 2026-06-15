// Turns a GitHub webhook event into the four values the WhatsApp template needs.
//
//   {{1}} repo      -> repository full name "org/repo" (also the button URL suffix)
//   {{2}} author    -> the person who triggered the event
//   {{3}} timestamp -> human-readable time
//   {{4}} commit    -> commit message for pushes; a short description for everything else

export type Fields = {
  repo: string;
  author: string;
  timestamp: string;
  commit: string;
};

/**
 * WhatsApp template parameters cannot contain newlines, tabs, or runs of 4+
 * spaces, and are length-limited. Flatten and trim every value before sending.
 */
export function sanitize(input: unknown, max = 250): string {
  if (input === null || input === undefined) return "";
  let s = String(input)
    .replace(/[\r\n\t]+/g, " ")
    .replace(/\s{2,}/g, " ")
    .trim();
  if (s.length > max) s = s.slice(0, max - 1).trimEnd() + "\u2026";
  return s;
}

function formatTime(iso?: string): string {
  const d = iso ? new Date(iso) : new Date();
  if (isNaN(d.getTime())) return formatTime();
  try {
    return new Intl.DateTimeFormat("es-MX", {
      dateStyle: "medium",
      timeStyle: "short",
      timeZone: process.env.ALERT_TIMEZONE || "America/Mexico_City",
    }).format(d);
  } catch {
    return d.toISOString();
  }
}

export function formatFields(event: string, p: any): Fields {
  const repoFull: string =
    p?.repository?.full_name || p?.organization?.login || "organization";
  const author: string =
    p?.sender?.login || p?.pusher?.name || p?.organization?.login || "unknown";

  // Pushes carry their own commit time; everything else uses receipt time.
  const timeSource = event === "push" ? p?.head_commit?.timestamp : undefined;

  return {
    repo: sanitize(repoFull, 200) || "organization",
    author: sanitize(author, 100) || "unknown",
    timestamp: sanitize(formatTime(timeSource), 100),
    commit: sanitize(describeEvent(event, p), 250) || "\u2014",
  };
}

/** A concise, human-readable description of whatever just happened. */
function describeEvent(event: string, p: any): string {
  const action: string = p?.action ? String(p.action) : "";

  switch (event) {
    case "push": {
      const branch = String(p?.ref || "").replace("refs/heads/", "");
      const count = Array.isArray(p?.commits) ? p.commits.length : 0;
      const extra = count > 1 ? ` (+${count - 1} more)` : "";
      const head = p?.head_commit?.message || "";
      if (head) return `[${branch}] ${head}${extra}`;
      if (p?.deleted) return `Deleted branch ${branch}`;
      if (p?.created) return `Created branch ${branch}`;
      return `Push to ${branch}${extra}`;
    }
    case "pull_request":
      return `PR #${p?.pull_request?.number} ${action}: ${p?.pull_request?.title || ""}`;
    case "pull_request_review":
      return `Review ${p?.review?.state || ""} on PR #${p?.pull_request?.number}`;
    case "pull_request_review_comment":
      return `Review comment on PR #${p?.pull_request?.number}`;
    case "issues":
      return `Issue #${p?.issue?.number} ${action}: ${p?.issue?.title || ""}`;
    case "issue_comment":
      return `Comment on #${p?.issue?.number}: ${p?.comment?.body || ""}`;
    case "create":
      return `Created ${p?.ref_type || "ref"} ${p?.ref || ""}`;
    case "delete":
      return `Deleted ${p?.ref_type || "ref"} ${p?.ref || ""}`;
    case "fork":
      return `Forked to ${p?.forkee?.full_name || "a new repo"}`;
    case "star":
      return action === "deleted" ? "Star removed" : "New star \u2b50";
    case "watch":
      return "New watcher \u2b50";
    case "release":
      return `Release ${action}: ${p?.release?.tag_name || p?.release?.name || ""}`;
    case "repository":
      return `Repository ${action}`;
    case "public":
      return "Repository made public";
    case "member":
      return `Member ${action}: ${p?.member?.login || ""}`;
    case "membership":
      return `Membership ${action}: ${p?.member?.login || ""} in ${p?.team?.name || "team"}`;
    case "team":
      return `Team ${action}: ${p?.team?.name || ""}`;
    case "organization":
      return `Organization ${action}`;
    case "label":
      return `Label ${action}: ${p?.label?.name || ""}`;
    case "milestone":
      return `Milestone ${action}: ${p?.milestone?.title || ""}`;
    case "gollum":
      return "Wiki updated";
    case "deployment":
      return "Deployment created";
    case "deployment_status":
      return `Deployment ${p?.deployment_status?.state || ""}`;
    case "workflow_run":
      return `Workflow "${p?.workflow_run?.name || "run"}" ${p?.workflow_run?.conclusion || p?.workflow_run?.status || action}`;
    case "workflow_job":
      return `Job "${p?.workflow_job?.name || "job"}" ${p?.workflow_job?.conclusion || p?.workflow_job?.status || ""}`;
    case "check_run":
      return `Check "${p?.check_run?.name || ""}" ${p?.check_run?.conclusion || action}`;
    case "check_suite":
      return `Check suite ${p?.check_suite?.conclusion || action}`;
    default:
      return action ? `${event} (${action})` : `${event} event`;
  }
}
