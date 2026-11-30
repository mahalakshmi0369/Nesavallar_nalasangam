export type CurrentUser = {
	id: number | string
	firstName: string
	lastName: string
	mobileNumber: string
	dateOfBirth: string
	amountPaise: number | null
	paymentStatus: 'pending' | 'verified' | 'not_required'
	hasProfilePicture: boolean
}

const CURRENT_USER_KEY = 'current-user'

export function isCurrentUser(value: unknown): value is CurrentUser {
	if (!value || typeof value !== 'object') return false

	const user = value as Record<string, unknown>
	return (typeof user.id === 'number' && Number.isSafeInteger(user.id) && user.id > 0
		|| typeof user.id === 'string' && user.id.length > 0)
		&& typeof user.firstName === 'string'
		&& typeof user.lastName === 'string'
		&& typeof user.mobileNumber === 'string'
		&& typeof user.dateOfBirth === 'string'
		&& (user.amountPaise === null
			|| (typeof user.amountPaise === 'number'
				&& Number.isSafeInteger(user.amountPaise)
				&& user.amountPaise >= 0))
		&& (user.paymentStatus === 'pending'
			|| user.paymentStatus === 'verified'
			|| user.paymentStatus === 'not_required')
		&& typeof user.hasProfilePicture === 'boolean'
}

export function saveCurrentUser(user: CurrentUser) {
	sessionStorage.setItem(CURRENT_USER_KEY, JSON.stringify(user))
}

export function readCurrentUser(): CurrentUser | null {
	const storedUser = sessionStorage.getItem(CURRENT_USER_KEY)
	if (!storedUser) return null

	try {
		const user: unknown = JSON.parse(storedUser)
		if (isCurrentUser(user)) return user
	} catch {
		sessionStorage.removeItem(CURRENT_USER_KEY)
		return null
	}

	sessionStorage.removeItem(CURRENT_USER_KEY)
	return null
}

export function clearCurrentUser() {
	sessionStorage.removeItem(CURRENT_USER_KEY)
}
