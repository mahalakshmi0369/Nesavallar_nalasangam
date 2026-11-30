export const MERCHANT_UPI_ID = 'mahaprakashdgl@oksbi';

export type UpiPaymentApp = 'gpay' | 'phonepe';

export function createUpiPaymentUrl(
	amountPaise: number,
	registrationId: number | string | undefined,
	app: UpiPaymentApp,
): string {
	if (!Number.isSafeInteger(amountPaise) || amountPaise <= 0) {
		throw new RangeError('UPI payments require a positive INR amount.');
	}

	const amount = `${Math.floor(amountPaise / 100)}.${String(amountPaise % 100).padStart(2, '0')}`;
	const parameters = new URLSearchParams({
		pa: MERCHANT_UPI_ID,
		pn: 'mahaprakashdgl',
		am: amount,
		cu: 'INR',
	});
	if (registrationId !== undefined) {
		const reference = String(registrationId);
		parameters.set('tn', `User registration ${reference}`);
		parameters.set('tr', `REG-${reference}`);
	} else {
		parameters.set('tn', 'User registration payment');
	}

	const paymentUri = app === 'gpay' ? 'tez://upi/pay' : 'phonepe://pay';
	return `${paymentUri}?${parameters.toString()}`;
}
