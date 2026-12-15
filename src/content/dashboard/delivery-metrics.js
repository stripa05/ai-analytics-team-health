const reviewStatuses = new Set(["Testing", "In Review", "Staged"]);

export function isInReview(issue) {
  return reviewStatuses.has(issue.status);
}

export function isInProgress(issue) {
  return issue.statusType === "started" && issue.status !== "Blocked" && !isInReview(issue);
}
