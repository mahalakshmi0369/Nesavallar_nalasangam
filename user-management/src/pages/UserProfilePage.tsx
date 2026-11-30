import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import './UserProfilePage.css';
import { useLanguage } from '../i18n/LanguageContext';
import { fetchAsAdmin, loadAdminImage } from '../auth/session';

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

export default function UserProfilePage() {
	const { t } = useLanguage();
	const [users, setUsers] = useState<User[]>([]);
	const [profilePictures, setProfilePictures] = useState<Record<string, string>>({});
	const [loading, setLoading] = useState(true);
	const [error, setError] = useState(false);

	useEffect(() => {
		let active = true;

		fetchAsAdmin('/api/users')
			.then((response) => {
				if (!response.ok) throw new Error('Unable to load users.');
				return response.json() as Promise<unknown>;
			})
			.then((data) => {
				const records = Array.isArray(data)
					? data
					: data && typeof data === 'object' && 'users' in data && Array.isArray(data.users)
						? data.users
						: null;

				if (!records || !records.every(isApiUser)) {
					throw new Error('Unable to load users.');
				}

				if (active) {
					setUsers(records.map((user) => ({
						...user,
						hasProfilePicture: Boolean(user.hasProfilePicture),
					})));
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
	}, []);

	useEffect(() => {
		let active = true;
		const imageUrls: string[] = [];

		Promise.all(users.filter((user) => user.hasProfilePicture).map(async (user) => {
			const pictureUrl = await loadAdminImage(
				`/api/users/${encodeURIComponent(String(user.id))}/profile-picture`,
			);
			if (pictureUrl) imageUrls.push(pictureUrl);
			return [String(user.id), pictureUrl] as const;
		}))
			.then((entries) => {
				if (active) {
					setProfilePictures(Object.fromEntries(
						entries.filter((entry): entry is readonly [string, string] => entry[1] !== null),
					));
				} else {
					imageUrls.forEach((url) => URL.revokeObjectURL(url));
				}
			})
			.catch((imageError: unknown) => {
				if (active) console.error('Unable to load user profile pictures.', imageError);
			});

		return () => {
			active = false;
			imageUrls.forEach((url) => URL.revokeObjectURL(url));
		};
	}, [users]);

	return (
		<main className="users-page">
			<header className="users-page-header">
				<h1>{t('users')}</h1>
				{!loading && !error && (
					<p className="users-count">{users.length} {t('registeredUsers')}</p>
				)}
			</header>

			{loading ? (
				<p className="users-status" role="status">{t('loadingUsers')}</p>
			) : error ? (
				<p className="users-status users-error" role="alert">{t('usersLoadError')}</p>
			) : users.length === 0 ? (
				<p className="users-status">{t('noRegisteredUsers')}</p>
			) : (
				<ul className="users-card-list" aria-label={t('users')}>
					{users.map((user) => {
						const pictureUrl = profilePictures[String(user.id)];
						const fullName = `${user.firstName} ${user.lastName}`.trim();
						const paymentStatusLabel = user.paymentStatus === 'pending'
							? t('paymentPendingStatus')
							: user.paymentStatus === 'verified'
								? t('paymentVerifiedStatus')
								: t('paymentNotRequiredStatus');

						return (
							<li className="user-card" key={user.id}>
								<div className="user-avatar">
									<svg viewBox="0 0 24 24" aria-hidden="true">
										<circle cx="12" cy="8" r="4" />
										<path d="M4.5 21a7.5 7.5 0 0 1 15 0" />
									</svg>
									{user.hasProfilePicture && pictureUrl && (
										<img
											src={pictureUrl}
											alt={fullName}
										/>
									)}
								</div>
								<div className="user-card-content">
									<h2>{fullName}</h2>
									<p className="user-mobile">{user.mobileNumber}</p>
									<p className={`user-payment-status user-payment-status--${user.paymentStatus}`}>
										<span>{t('paymentStatus')}:</span>
										<strong>{paymentStatusLabel}</strong>
									</p>
								</div>
								<Link className="user-details-link" to={`/users/${encodeURIComponent(String(user.id))}`}>
									{t('viewDetails')}
								</Link>
							</li>
						);
					})}
				</ul>
			)}
		</main>
	);
}
