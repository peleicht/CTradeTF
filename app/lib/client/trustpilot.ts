const TRUSTPILOT_REVIEW_PROMPT_DISMISSED_KEY = "dont_show_trustpilot_review_prompt";

export function isTrustpilotReviewPromptDismissed() {
	return localStorage.getItem(TRUSTPILOT_REVIEW_PROMPT_DISMISSED_KEY) === "1";
}

export function dismissTrustpilotReviewPrompt() {
	localStorage.setItem(TRUSTPILOT_REVIEW_PROMPT_DISMISSED_KEY, "1");
}
