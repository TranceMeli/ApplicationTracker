export const STATUS_KEYS = ['planned', 'unsure', 'applied', 'interview', 'offer', 'rejected', 'ghosted', 'withdrawn']

// The built-in values of the free-text type of an application (independent of the status): a job posting ("Stelle"),
// an unsolicited application ("Initiativ") and an application through an agency or recruiter ("Vermittler").
export const BUILTIN_KINDS = ['posting', 'initiative', 'agency']

// How much an application matters to the user (the field stays empty until one is chosen).
export const PRIORITY_KEYS = ['low', 'medium', 'high']

// Statuses that end the process: nothing is awaited any more. "Withdrawn" is the applicant's own decision, "ghosted" means the company never answered.
export const CLOSED_STATUSES = ['rejected', 'ghosted', 'offer', 'withdrawn']

// A follow up only makes sense while an answer is still awaited.
export const OPEN_STATUSES = ['applied']

// Statuses of applications that were really sent.
export const SENT_STATUSES = ['applied', 'interview', 'rejected', 'ghosted', 'offer']
