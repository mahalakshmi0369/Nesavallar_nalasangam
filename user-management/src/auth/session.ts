import { apiUrl } from '../api'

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
const CURRENT_USER_TOKEN_KEY = 'current-user-token'
const ADMIN_TOKEN_KEY = 'admin-token'
const SESSION_TOKEN_PATTERN = /^[A-Za-z0-9_-]{43}$/

export function isSessionToken(value: unknown): value is string {
	return typeof value === 'string' && SESSION_TOKEN_PATTERN.test(value)
}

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

export function saveCurrentUser(user: CurrentUser, token: string) {
	if (!isSessionToken(token)) throw new Error('Invalid user session token.')
	sessionStorage.setItem(CURRENT_USER_KEY, JSON.stringify(user))
	sessionStorage.setItem(CURRENT_USER_TOKEN_KEY, token)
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
	sessionStorage.removeItem(CURRENT_USER_TOKEN_KEY)
}

export function readCurrentUserToken(): string | null {
	const token = sessionStorage.getItem(CURRENT_USER_TOKEN_KEY)
	return isSessionToken(token) ? token : null
}

export function saveAdminToken(token: string) {
	if (!isSessionToken(token)) throw new Error('Invalid admin session token.')
	sessionStorage.setItem(ADMIN_TOKEN_KEY, token)
}

export function readAdminToken(): string | null {
	const token = sessionStorage.getItem(ADMIN_TOKEN_KEY)
	return isSessionToken(token) ? token : null
}

export function clearAdminToken() {
	sessionStorage.removeItem(ADMIN_TOKEN_KEY)
}

async function authenticatedFetch(
	path: `/api/${string}`,
	token: string | null,
	clearSession: () => void,
	loginPath: string,
	init: RequestInit = {},
): Promise<Response> {
	if (!token) throw new Error('A signed-in session is required.')

	const headers = new Headers(init.headers)
	headers.set('Authorization', `Bearer ${token}`)
	const response = await fetch(apiUrl(path), { ...init, headers })

	if (response.status === 401) {
		clearSession()
		window.location.replace(loginPath)
	}

	return response
}

export function fetchAsAdmin(path: `/api/${string}`, init?: RequestInit): Promise<Response> {
	return authenticatedFetch(path, readAdminToken(), clearAdminToken, '/admin/login', init)
}

export function fetchAsUser(path: `/api/${string}`, init?: RequestInit): Promise<Response> {
	return authenticatedFetch(path, readCurrentUserToken(), clearCurrentUser, '/login', init)
}

export async function loadAdminImage(path: `/api/${string}`): Promise<string | null> {
	const response = await fetchAsAdmin(path)
	if (!response.ok) return null
	return URL.createObjectURL(await response.blob())
}

export async function loadUserImage(path: `/api/${string}`): Promise<string | null> {
	const response = await fetchAsUser(path)
	if (!response.ok) return null
	return URL.createObjectURL(await response.blob())
}

export async function logoutSession() {
	const token = readAdminToken() ?? readCurrentUserToken()
	clearCurrentUser()
	clearAdminToken()
	if (!token) return

	const response = await fetch(apiUrl('/api/auth/logout'), {
		method: 'POST',
		headers: { Authorization: `Bearer ${token}` },
	})
	if (!response.ok && response.status !== 401) {
		throw new Error('Unable to end the server session.')
	}
}
