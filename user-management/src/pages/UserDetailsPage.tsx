import { useEffect, useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import { fetchAsAdmin, loadAdminImage } from '../auth/session';
import { useLanguage } from '../i18n/LanguageContext';
import { createUpiPaymentUrl } from '../payments/upi';
import './UserDetailsPage.css';

type PaymentStatus = 'pending' | 'verified' | 'not_required';

type User = {
	id: number | string;
	firstName: string;
	lastName: string;
	mobileNumber: string;
	dateOfBirth: string;
	amountPaise: number | null;
	paymentStatus: PaymentStatus;
	hasProfilePicture: boolean;
};

type ApiUser = Omit<User, 'hasProfilePicture'> & {
	hasProfilePicture: boolean | number;
};

function isApiUser(value: unknown): value is ApiUser {
	if (!value || typeof value !== 'object') return false;

	const user = value as Record<string, unknown>;
	return (typeof user.id === 'number' || typeof user.id === 'string')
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
		&& (typeof user.hasProfilePicture === 'boolean'
			|| user.hasProfilePicture === 0
			|| user.hasProfilePicture === 1);
}

export default function UserDetailsPage() {
	const { id } = useParams();
	const { t } = useLanguage();
	const [user, setUser] = useState<User | null>(null);
	const [loading, setLoading] = useState(true);
	const [error, setError] = useState(false);
	const [notFound, setNotFound] = useState(false);
	const [editing, setEditing] = useState(false);
	const [saving, setSaving] = useState(false);
	const [acceptingPayment, setAcceptingPayment] = useState(false);
	const [mobileNumber, setMobileNumber] = useState('');
	const [updateError, setUpdateError] = useState('');
	const [updateSuccess, setUpdateSuccess] = useState(false);
	const [paymentAcceptError, setPaymentAcceptError] = useState('');
	const [profilePicture, setProfilePicture] = useState<{ userId: string; url: string } | null>(null);

	useEffect(() => {
		let active = true;

		if (!id) {
			return () => {
				active = false;
			};
		}

		fetchAsAdmin(`/api/users/${encodeURIComponent(id)}`)
			.then(async (response) => {
				if (response.status === 404) {
					if (active) setNotFound(true);
					return null;
				}
				if (!response.ok) throw new Error('Unable to load user details.');

				const data: unknown = await response.json();
				if (!isApiUser(data)) throw new Error('Unable to load user details.');
				return data;
			})
			.then((data) => {
				if (active && data) {
					setUser({
						...data,
						hasProfilePicture: Boolean(data.hasProfilePicture),
					});
				}
			})
			.catch(() => {
				if (active) setError(true);
			})
			.finally(() => {
				if (active) setLoading(false);
			});

		return () => {
			active = false;
		};
	}, [id]);

	const userId = user ? String(user.id) : null;
	const hasProfilePicture = Boolean(user?.hasProfilePicture);
	const pictureUrl = userId && profilePicture?.userId === userId ? profilePicture.url : '';

	useEffect(() => {
		let active = true;
		let imageUrl: string | null = null;

		if (!userId || !hasProfilePicture) {
			return () => {
				active = false;
			};
		}

		loadAdminImage(`/api/users/${encodeURIComponent(userId)}/profile-picture`)
			.then((url) => {
				imageUrl = url;
				if (active && url) setProfilePicture({ userId, url });
				else if (url) URL.revokeObjectURL(url);
			})
			.catch((imageError: unknown) => {
				console.error('Unable to load user profile picture.', imageError);
			});

		return () => {
			active = false;
			if (imageUrl) URL.revokeObjectURL(imageUrl);
		};
	}, [userId, hasProfilePicture]);

	async function handleUpdate(event: FormEvent<HTMLFormElement>) {
		event.preventDefault();
		if (!id) return;

		setSaving(true);
		setUpdateError('');
		setUpdateSuccess(false);
		const formData = new FormData(event.currentTarget);

		try {
			const response = await fetchAsAdmin(`/api/users/${encodeURIComponent(id)}`, {
				method: 'PUT',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({
					firstName: String(formData.get('firstName') ?? '').trim(),
					lastName: String(formData.get('lastName') ?? '').trim(),
					mobileNumber: String(formData.get('mobileNumber') ?? '').trim(),
					dateOfBirth: String(formData.get('dateOfBirth') ?? ''),
					amount: String(formData.get('amount') ?? ''),
				}),
			});

			if (!response.ok) {
				setUpdateError(response.status === 409
					? t('duplicateMobile')
					: response.status === 400
						? t('invalidRegistration')
						: t('userUpdateError'));
				return;
			}

			const data: unknown = await response.json();
			if (!isApiUser(data)) throw new Error('Invalid user details response.');
			setUser({
				...data,
				hasProfilePicture: Boolean(data.hasProfilePicture),
			});
			setEditing(false);
			setUpdateSuccess(true);
		} catch {
			setUpdateError(t('userUpdateError'));
		} finally {
			setSaving(false);
		}
	}

	async function handleAcceptPayment() {
		if (!id || !user || user.paymentStatus !== 'pending') return;

		setAcceptingPayment(true);
		setPaymentAcceptError('');

		try {
			const response = await fetchAsAdmin(`/api/users/${encodeURIComponent(id)}/accept-payment`, {
				method: 'POST',
			});
			if (!response.ok) {
				setPaymentAcceptError(t('paymentAcceptError'));
				return;
			}

			const data: unknown = await response.json();
			if (!isApiUser(data)) throw new Error('Invalid payment acceptance response.');
			setUser({
				...data,
				hasProfilePicture: Boolean(data.hasProfilePicture),
			});
		} catch {
			setPaymentAcceptError(t('paymentAcceptError'));
		} finally {
			setAcceptingPayment(false);
		}
	}

	return (
		<main className="user-profile-page">
			<Link className="user-profile-back" to="/users">
				<span aria-hidden="true">←</span> {t('backToUsers')}
			</Link>

			{!id || notFound ? (
				<p className="users-status">{t('userNotFound')}</p>
			) : loading ? (
				<p className="users-status" role="status">{t('loadingUsers')}</p>
			) : error ? (
				<p className="users-status users-error" role="alert">{t('usersLoadError')}</p>
			) : !user ? (
				<p className="users-status">{t('userNotFound')}</p>
			) : (
				<section className="user-profile-card">
					<h1>{t('userDetails')}</h1>
					<div className="user-profile-avatar">
						<svg viewBox="0 0 24 24" aria-hidden="true">
							<circle cx="12" cy="8" r="4" />
							<path d="M4.5 21a7.5 7.5 0 0 1 15 0" />
						</svg>
						{user.hasProfilePicture && pictureUrl && (
							<img
								src={pictureUrl}
								alt={user.firstName}
							/>
						)}
					</div>
					{editing ? (
						<form className="user-profile-form" onSubmit={handleUpdate}>
							<label htmlFor="edit-first-name">{t('firstName')}</label>
							<input
								id="edit-first-name"
								name="firstName"
								type="text"
								defaultValue={user.firstName}
								autoComplete="given-name"
								maxLength={80}
								required
							/>

							<label htmlFor="edit-last-name">{t('lastName')}</label>
							<input
								id="edit-last-name"
								name="lastName"
								type="text"
								defaultValue={user.lastName}
								autoComplete="family-name"
								maxLength={80}
								required
							/>

							<label htmlFor="edit-mobile-number">{t('mobileNumber')}</label>
							<input
								id="edit-mobile-number"
								name="mobileNumber"
								type="tel"
								inputMode="numeric"
								autoComplete="tel"
								minLength={10}
								maxLength={10}
								pattern="[0-9]{10}"
								title={t('mobileNumberHint')}
								value={mobileNumber}
								onChange={(event) => {
									setMobileNumber(event.currentTarget.value.replace(/\D/g, '').slice(0, 10));
								}}
								required
							/>

							<label htmlFor="edit-date-of-birth">{t('dateOfBirth')}</label>
							<input
								id="edit-date-of-birth"
								name="dateOfBirth"
								type="date"
								max={new Date().toISOString().slice(0, 10)}
								defaultValue={user.dateOfBirth}
								required
							/>

							<label htmlFor="edit-amount">{t('amount')}</label>
							<input
								id="edit-amount"
								name="amount"
								type="number"
								inputMode="decimal"
								min="0.01"
								step="0.01"
								defaultValue={user.amountPaise === null ? '' : (user.amountPaise / 100).toFixed(2)}
								required
							/>

							{updateError && <p className="user-update-message user-update-error" role="alert">{updateError}</p>}
							<div className="user-profile-actions">
								<button className="user-profile-primary-button" type="submit" disabled={saving}>
									{saving ? t('updatingUser') : t('saveChanges')}
								</button>
								<button
									className="user-profile-secondary-button"
									type="button"
									disabled={saving}
									onClick={() => setEditing(false)}
								>
									{t('cancel')}
								</button>
							</div>
						</form>
					) : (
						<>
							<dl className="user-profile-details">
								<div>
									<dt>{t('firstName')}</dt>
									<dd>{user.firstName}</dd>
								</div>
								<div>
									<dt>{t('lastName')}</dt>
									<dd>{user.lastName}</dd>
								</div>
								<div>
									<dt>{t('mobileNumber')}</dt>
									<dd>{user.mobileNumber}</dd>
								</div>
								<div>
									<dt>{t('dateOfBirth')}</dt>
									<dd>{user.dateOfBirth}</dd>
								</div>
								<div>
									<dt>{t('amount')}</dt>
									<dd>{user.amountPaise === null ? t('amountUnavailable') : `₹${(user.amountPaise / 100).toFixed(2)}`}</dd>
								</div>
								<div>
									<dt>{t('paymentStatus')}</dt>
									<dd>{t(user.paymentStatus === 'pending'
										? 'paymentPendingStatus'
										: user.paymentStatus === 'verified'
											? 'paymentVerifiedStatus'
											: 'paymentNotRequiredStatus')}
									</dd>
								</div>
							</dl>
							{updateSuccess && (
								<p className="user-update-message user-update-success" role="status">{t('userUpdateSuccess')}</p>
							)}
							{paymentAcceptError && (
								<p className="user-update-message user-update-error" role="alert">{paymentAcceptError}</p>
							)}
							<div className="user-profile-actions">
								{user.paymentStatus === 'pending' && (
									<button
										className="user-profile-primary-button"
										type="button"
										disabled={acceptingPayment}
										onClick={handleAcceptPayment}
									>
										{acceptingPayment ? t('acceptingPayment') : t('acceptPayment')}
									</button>
								)}
								{user.paymentStatus === 'pending' && user.amountPaise !== null && user.amountPaise > 0 && (
									<>
										<a
											className="user-profile-payment-link"
											href={createUpiPaymentUrl(user.amountPaise, user.id, 'gpay')}
										>
											{t('gpay')}
										</a>
										<a
											className="user-profile-payment-link"
											href={createUpiPaymentUrl(user.amountPaise, user.id, 'phonepe')}
										>
											{t('phonePe')}
										</a>
									</>
								)}
								<button
									className="user-profile-primary-button"
									type="button"
									onClick={() => {
										setMobileNumber(user.mobileNumber);
										setUpdateError('');
										setUpdateSuccess(false);
										setEditing(true);
									}}
								>
									<svg className="user-edit-icon" viewBox="0 0 24 24" aria-hidden="true">
										<path d="M12 20h9" />
										<path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L8 18l-4 1 1-4Z" />
									</svg>
									{t('edit')}
								</button>
							</div>
						</>
					)}
				</section>
			)}
		</main>
	);
}
