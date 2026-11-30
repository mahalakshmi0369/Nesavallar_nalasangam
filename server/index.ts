import express = require("express");
import cors = require("cors");
import crypto = require("node:crypto");
import database = require('./database');

const { db, initializeDatabase } = database;

const app = express();

const frontendOrigin = process.env.FRONTEND_ORIGIN;
app.use(cors(frontendOrigin ? { origin: frontendOrigin } : undefined));
app.use(express.json({ limit: '3mb' }));

const adminMobileNumber = process.env.ADMIN_MOBILE_NUMBER?.trim() ?? '';
const adminPassword = process.env.ADMIN_PASSWORD ?? '';
const adminPasswordHashPromise = /^\d{10}$/.test(adminMobileNumber)
  && adminPassword.length >= 8
  && adminPassword.length <= 128
  ? hashPassword(adminPassword)
  : null;
const sessionLifetimeMs = 12 * 60 * 60 * 1000;

const userSummaryColumns = `
  id,
  first_name AS "firstName",
  last_name AS "lastName",
  mobile_number AS "mobileNumber",
  date_of_birth AS "dateOfBirth",
  amount_paise::double precision AS "amountPaise",
  payment_status AS "paymentStatus",
  CASE WHEN profile_picture IS NULL THEN 0 ELSE 1 END AS "hasProfilePicture"
`;

function parseAmountInPaise(value: unknown): number | null {
  if (typeof value !== 'string' || !/^\d+(?:\.\d{1,2})?$/.test(value)) {
    return null;
  }

  const [rupees, fraction = ''] = value.split('.');
  const digits = `${rupees}${fraction.padEnd(2, '0')}`.replace(/^0+(?=\d)/, '');
  const amountPaise = Number(digits);
  return Number.isSafeInteger(amountPaise) && amountPaise > 0 ? amountPaise : null;
}

function isValidImageData(mimeType: string, data: Buffer): boolean {
  if (mimeType === 'image/png') {
    return data.length >= 8 && data.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
  }
  if (mimeType === 'image/jpeg') {
    return data.length >= 3 && data[0] === 255 && data[1] === 216 && data[2] === 255;
  }
  if (mimeType === 'image/webp') {
    return data.length >= 12 && data.toString('ascii', 0, 4) === 'RIFF' && data.toString('ascii', 8, 12) === 'WEBP';
  }
  return false;
}

function hashPassword(password: string): Promise<string> {
  const salt = crypto.randomBytes(16);
  return new Promise((resolve, reject) => {
    crypto.scrypt(password, salt, 64, (error, derivedKey) => {
      if (error) {
        reject(error);
        return;
      }

      resolve(`${salt.toString('hex')}:${derivedKey.toString('hex')}`);
    });
  });
}

function verifyPassword(password: string, passwordHash: string): Promise<boolean> {
  const [saltHex, keyHex] = passwordHash.split(':');
  if (!saltHex || !keyHex || !/^[\da-f]{32}$/i.test(saltHex) || !/^[\da-f]{128}$/i.test(keyHex)) {
    return Promise.resolve(false);
  }

  const salt = Buffer.from(saltHex, 'hex');
  const expectedKey = Buffer.from(keyHex, 'hex');
  return new Promise((resolve, reject) => {
    crypto.scrypt(password, salt, expectedKey.length, (error, derivedKey) => {
      if (error) {
        reject(error);
        return;
      }

      resolve(crypto.timingSafeEqual(derivedKey, expectedKey));
    });
  });
}

function safeEqualText(first: string, second: string): boolean {
  const firstHash = crypto.createHash('sha256').update(first).digest();
  const secondHash = crypto.createHash('sha256').update(second).digest();
  return crypto.timingSafeEqual(firstHash, secondHash);
}

function getBearerToken(req: express.Request): string | null {
  const match = /^Bearer ([A-Za-z0-9_-]{43})$/.exec(req.get('authorization') ?? '');
  return match?.[1] ?? null;
}

type AuthSession = {
  role: 'admin' | 'user';
  userId: number | null;
};

async function findAuthSession(req: express.Request): Promise<AuthSession | null> {
  const token = getBearerToken(req);
  if (!token) return null;

  const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
  const result = await db.query<AuthSession>(`
    SELECT role, user_id AS "userId"
    FROM auth_sessions
    WHERE token_hash = $1 AND expires_at > NOW()
  `, [tokenHash]);
  return result.rows[0] ?? null;
}

async function createAuthSession(role: AuthSession['role'], userId: number | null) {
  const token = crypto.randomBytes(32).toString('base64url');
  const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
  const expiresAt = new Date(Date.now() + sessionLifetimeMs);

  await db.query('DELETE FROM auth_sessions WHERE expires_at <= NOW()');
  await db.query(`
    INSERT INTO auth_sessions (token_hash, role, user_id, expires_at)
    VALUES ($1, $2, $3, $4)
  `, [tokenHash, role, userId, expiresAt]);

  return { token, expiresAt: expiresAt.toISOString() };
}

const requireAdmin: express.RequestHandler = async (req, res, next) => {
  try {
    const session = await findAuthSession(req);
    if (session?.role !== 'admin') {
      res.sendStatus(401);
      return;
    }

    res.set('Cache-Control', 'no-store');
    next();
  } catch (error) {
    console.error('Unable to verify admin session.', error);
    res.status(500).json({ message: 'Unable to verify admin session. Please try again.' });
  }
};

function isUniqueViolation(error: unknown): boolean {
  return typeof error === 'object'
    && error !== null
    && 'code' in error
    && error.code === '23505';
}

if (!adminPasswordHashPromise) {
  console.warn('Admin sign-in is disabled. Configure ADMIN_MOBILE_NUMBER and ADMIN_PASSWORD.');
}

// 2. GET endpoint to fetch all items
app.get('/api/items', async (_req, res) => {
  const result = await db.query('SELECT * FROM items');
  res.json(result.rows);
});

// 3. POST endpoint to add a new item
app.post('/api/items', async (req, res) => {
  const { name } = req.body;
  const result = await db.query(
    'INSERT INTO items (name) VALUES ($1) RETURNING id',
    [name],
  );
  res.json({ id: result.rows[0].id, name });
});

app.post('/api/admin/login', async (req, res) => {
  if (!adminPasswordHashPromise) {
    return res.status(503).json({
      message: 'Admin sign-in is not configured. Set ADMIN_MOBILE_NUMBER and ADMIN_PASSWORD on the API service.',
    });
  }

  const body: unknown = req.body;
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return res.status(400).json({ message: 'Enter the admin mobile number and password.' });
  }

  const input = body as Record<string, unknown>;
  const mobileNumber = typeof input.mobileNumber === 'string' ? input.mobileNumber.trim() : '';
  const password = typeof input.password === 'string' ? input.password : '';

  if (!/^\d{10}$/.test(mobileNumber) || password.length < 8 || password.length > 128) {
    return res.status(401).json({ message: 'Mobile number or password is incorrect.' });
  }

  try {
    const passwordHash = await adminPasswordHashPromise;
    const mobileMatches = safeEqualText(mobileNumber, adminMobileNumber);
    const passwordMatches = await verifyPassword(password, passwordHash);
    if (!mobileMatches || !passwordMatches) {
      return res.status(401).json({ message: 'Mobile number or password is incorrect.' });
    }

    const session = await createAuthSession('admin', null);
    res.set('Cache-Control', 'no-store');
    return res.json(session);
  } catch (error) {
    console.error('Unable to sign in as admin.', error);
    return res.status(500).json({ message: 'Unable to sign in. Please try again.' });
  }
});

app.post('/api/auth/logout', async (req, res) => {
  const token = getBearerToken(req);
  if (!token) return res.sendStatus(401);

  try {
    const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
    const result = await db.query('DELETE FROM auth_sessions WHERE token_hash = $1', [tokenHash]);
    return result.rowCount ? res.sendStatus(204) : res.sendStatus(401);
  } catch (error) {
    console.error('Unable to end session.', error);
    return res.status(500).json({ message: 'Unable to end the session. Please try again.' });
  }
});

app.get('/api/users', requireAdmin, async (_req, res) => {
  const result = await db.query(`
    SELECT ${userSummaryColumns}
    FROM users
    ORDER BY id DESC
  `);

  res.json(result.rows);
});

app.get('/api/users/:id', requireAdmin, async (req, res) => {
  const userId = Number(req.params.id);
  if (!Number.isSafeInteger(userId) || userId < 1) {
    return res.sendStatus(404);
  }

  const result = await db.query(`
    SELECT ${userSummaryColumns}
    FROM users
    WHERE id = $1
  `, [userId]);
  const user = result.rows[0];

  if (!user) {
    return res.sendStatus(404);
  }

  return res.json(user);
});

app.post('/api/users/:id/accept-payment', requireAdmin, async (req, res) => {
  const userId = Number(req.params.id);
  if (!Number.isSafeInteger(userId) || userId < 1) {
    return res.sendStatus(404);
  }

  try {
    const result = await db.query(`
      UPDATE users
      SET payment_status = 'verified'
      WHERE id = $1 AND payment_status = 'pending'
      RETURNING ${userSummaryColumns}
    `, [userId]);

    if (result.rowCount === 0) {
      const existingUser = await db.query('SELECT id FROM users WHERE id = $1', [userId]);
      if (existingUser.rowCount === 0) {
        return res.sendStatus(404);
      }

      return res.status(409).json({ message: 'This payment is no longer pending.' });
    }

    return res.json(result.rows[0]);
  } catch (error) {
    console.error('Unable to accept user payment.', error);
    return res.status(500).json({ message: 'Unable to accept payment. Please try again.' });
  }
});

app.put('/api/users/:id', requireAdmin, async (req, res) => {
  const userId = Number(req.params.id);
  if (!Number.isSafeInteger(userId) || userId < 1) {
    return res.sendStatus(404);
  }

  const body: unknown = req.body;
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return res.status(400).json({ message: 'Please provide valid user details.' });
  }

  const input = body as Record<string, unknown>;
  const firstName = typeof input.firstName === 'string' ? input.firstName.trim() : '';
  const lastName = typeof input.lastName === 'string' ? input.lastName.trim() : '';
  const mobileNumber = typeof input.mobileNumber === 'string' ? input.mobileNumber.trim() : '';
  const dateOfBirth = typeof input.dateOfBirth === 'string' ? input.dateOfBirth : '';
  const amountPaise = parseAmountInPaise(input.amount);

  if (!firstName || firstName.length > 80 || lastName.length > 80) {
    return res.status(400).json({ message: 'Enter a first name up to 80 characters; a last name may contain at most 80 characters.' });
  }

  if (!/^\d{10}$/.test(mobileNumber)) {
    return res.status(400).json({ message: 'Enter a mobile number with exactly 10 digits.' });
  }

  if (amountPaise === null) {
    return res.status(400).json({ message: 'Enter a valid INR amount with up to 2 decimal places.' });
  }

  const dateParts = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateOfBirth);
  if (!dateParts) {
    return res.status(400).json({ message: 'Enter a valid date of birth.' });
  }

  const year = Number(dateParts[1]);
  const month = Number(dateParts[2]);
  const day = Number(dateParts[3]);
  const parsedDate = new Date(Date.UTC(year, month - 1, day));
  const validDate = parsedDate.getUTCFullYear() === year
    && parsedDate.getUTCMonth() === month - 1
    && parsedDate.getUTCDate() === day
    && dateOfBirth <= new Date().toISOString().slice(0, 10);

  if (!validDate) {
    return res.status(400).json({ message: 'Enter a valid date of birth that is not in the future.' });
  }

  try {
    const result = await db.query(`
      UPDATE users
      SET first_name = $1, last_name = $2, mobile_number = $3, date_of_birth = $4, amount_paise = $5
      WHERE id = $6
      RETURNING id
    `, [firstName, lastName, mobileNumber, dateOfBirth, amountPaise, userId]);

    if (result.rowCount === 0) {
      return res.sendStatus(404);
    }

    const userResult = await db.query(`
      SELECT ${userSummaryColumns}
      FROM users
      WHERE id = $1
    `, [userId]);
    const user = userResult.rows[0];

    if (!user) {
      return res.sendStatus(404);
    }

    return res.json(user);
  } catch (error) {
    if (isUniqueViolation(error)) {
      return res.status(409).json({ message: 'An account with this mobile number already exists.' });
    }

    console.error('Unable to update user.', error);
    return res.status(500).json({ message: 'Unable to update user details. Please try again.' });
  }
});

app.get('/api/users/:id/profile-picture', async (req, res) => {
  const userId = Number(req.params.id);
  if (!Number.isSafeInteger(userId) || userId < 1) {
    return res.sendStatus(404);
  }

  let session: AuthSession | null;
  try {
    session = await findAuthSession(req);
  } catch (error) {
    console.error('Unable to verify profile-picture session.', error);
    return res.status(500).json({ message: 'Unable to load profile picture. Please try again.' });
  }

  if (!session) return res.sendStatus(401);
  if (session.role !== 'admin' && session.userId !== userId) return res.sendStatus(403);

  const result = await db.query<{
    profilePicture: Buffer | null;
    profilePictureType: string | null;
  }>(`
    SELECT
      profile_picture AS "profilePicture",
      profile_picture_type AS "profilePictureType"
    FROM users
    WHERE id = $1
  `, [userId]);
  const user = result.rows[0];

  if (!user?.profilePicture || !user.profilePictureType) {
    return res.sendStatus(404);
  }

  res.set('Content-Type', user.profilePictureType);
  res.set('Cache-Control', 'private, no-store');
  return res.send(user.profilePicture);
});

app.post('/api/users', async (req, res) => {
  const body: unknown = req.body;
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return res.status(400).json({ message: 'Please provide valid registration details.' });
  }

  const input = body as Record<string, unknown>;
  const firstName = typeof input.firstName === 'string' ? input.firstName.trim() : '';
  const lastName = typeof input.lastName === 'string' ? input.lastName.trim() : '';
  const rawMobileNumber = typeof input.mobileNumber === 'string' ? input.mobileNumber.trim() : '';
  const dateOfBirth = typeof input.dateOfBirth === 'string' ? input.dateOfBirth : '';
  const amountPaise = parseAmountInPaise(input.amount);
  const password = typeof input.password === 'string' ? input.password : '';
  const profilePictureDataUrl = input.profilePictureDataUrl;
  const mobileNumber = rawMobileNumber;
  const dateParts = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateOfBirth);

  if (!firstName || firstName.length > 80 || !lastName || lastName.length > 80) {
    return res.status(400).json({ message: 'Enter a first and last name (up to 80 characters each).' });
  }

  if (!/^\d{10}$/.test(mobileNumber)) {
    return res.status(400).json({ message: 'Enter a mobile number with exactly 10 digits.' });
  }

  if (amountPaise === null) {
    return res.status(400).json({ message: 'Enter a valid INR amount with up to 2 decimal places.' });
  }

  if (password.length < 8 || password.length > 128) {
    return res.status(400).json({ message: 'Password must be between 8 and 128 characters.' });
  }

  let profilePicture: Buffer | null = null;
  let profilePictureType: string | null = null;
  if (profilePictureDataUrl !== undefined && profilePictureDataUrl !== null) {
    if (typeof profilePictureDataUrl !== 'string') {
      return res.status(400).json({ message: 'Choose a valid profile picture.' });
    }

    const imageMatch = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/]+={0,2})$/.exec(profilePictureDataUrl);
    if (!imageMatch || !imageMatch[1] || !imageMatch[2]) {
      return res.status(400).json({ message: 'Choose a valid JPG, PNG, or WebP profile picture.' });
    }

    profilePicture = Buffer.from(imageMatch[2], 'base64');
    profilePictureType = imageMatch[1];
    if (
      profilePicture.length > 2 * 1024 * 1024
      || profilePicture.toString('base64') !== imageMatch[2]
      || !isValidImageData(profilePictureType, profilePicture)
    ) {
      return res.status(400).json({ message: 'Profile picture must be a valid image no larger than 2 MB.' });
    }
  }

  if (!dateParts) {
    return res.status(400).json({ message: 'Enter a valid date of birth.' });
  }

  const year = Number(dateParts[1]);
  const month = Number(dateParts[2]);
  const day = Number(dateParts[3]);
  const parsedDate = new Date(Date.UTC(year, month - 1, day));
  const validDate = parsedDate.getUTCFullYear() === year
    && parsedDate.getUTCMonth() === month - 1
    && parsedDate.getUTCDate() === day
    && dateOfBirth <= new Date().toISOString().slice(0, 10);

  if (!validDate) {
    return res.status(400).json({ message: 'Enter a valid date of birth that is not in the future.' });
  }

  try {
    const passwordHash = await hashPassword(password);
    const result = await db.query(`
      INSERT INTO users (
        first_name, last_name, mobile_number, date_of_birth, amount_paise, payment_status, password_hash,
        profile_picture, profile_picture_type
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
      RETURNING id
    `, [
      firstName,
      lastName,
      mobileNumber,
      dateOfBirth,
      amountPaise,
      'pending',
      passwordHash,
      profilePicture,
      profilePictureType,
    ]);

    return res.status(201).json({
      id: result.rows[0].id,
      firstName,
      lastName,
      mobileNumber,
      dateOfBirth,
      amountPaise,
      paymentStatus: 'pending',
    });
  } catch (error) {
    if (isUniqueViolation(error)) {
      return res.status(409).json({ message: 'An account with this mobile number already exists.' });
    }

    console.error('Unable to register user.', error);
    return res.status(500).json({ message: 'Unable to register user. Please try again.' });
  }
});

app.post('/api/login', async (req, res) => {
  const body: unknown = req.body;
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return res.status(400).json({ message: 'Enter your mobile number and password.' });
  }

  const input = body as Record<string, unknown>;
  const rawMobileNumber = typeof input.mobileNumber === 'string' ? input.mobileNumber.trim() : '';
  const mobileNumber = rawMobileNumber;
  const password = typeof input.password === 'string' ? input.password : '';

  if (!/^\d{10}$/.test(mobileNumber) || password.length < 8 || password.length > 128) {
    return res.status(400).json({ message: 'Enter a valid 10-digit mobile number and password.' });
  }

  try {
    const result = await db.query<{
      id: number;
      firstName: string;
      lastName: string;
      mobileNumber: string;
      dateOfBirth: string;
      amountPaise: number | null;
      passwordHash: string;
      paymentStatus: 'pending' | 'verified' | 'not_required';
      hasProfilePicture: number;
    }>(`
      SELECT
        id,
        first_name AS "firstName",
        last_name AS "lastName",
        mobile_number AS "mobileNumber",
        date_of_birth AS "dateOfBirth",
        amount_paise::double precision AS "amountPaise",
        password_hash AS "passwordHash",
        payment_status AS "paymentStatus",
        CASE WHEN profile_picture IS NULL THEN 0 ELSE 1 END AS "hasProfilePicture"
      FROM users
      WHERE mobile_number = $1
    `, [mobileNumber]);
    const user = result.rows[0];

    if (!user || !await verifyPassword(password, user.passwordHash)) {
      return res.status(401).json({ message: 'Mobile number or password is incorrect.' });
    }

    if (user.paymentStatus !== 'verified' && user.paymentStatus !== 'not_required') {
      return res.status(403).json({ message: 'Registration is pending payment verification.' });
    }

    const session = await createAuthSession('user', user.id);
    res.set('Cache-Control', 'no-store');
    return res.json({
      message: `Welcome, ${user.firstName}.`,
      token: session.token,
      expiresAt: session.expiresAt,
      user: {
        id: user.id,
        firstName: user.firstName,
        lastName: user.lastName,
        mobileNumber: user.mobileNumber,
        dateOfBirth: user.dateOfBirth,
        amountPaise: user.amountPaise,
        paymentStatus: user.paymentStatus,
        hasProfilePicture: Boolean(user.hasProfilePicture),
      },
    });
  } catch (error) {
    console.error('Unable to sign in.', error);
    return res.status(500).json({ message: 'Unable to sign in. Please try again.' });
  }
});

const port = process.env.PORT ? Number(process.env.PORT) : 5000;

initializeDatabase()
  .then(() => {
    app.listen(port, () => {
      console.log(`Backend listening on port ${port}`);
    });
  })
  .catch((error: unknown) => {
    console.error('Unable to initialize PostgreSQL database.', error);
    void db.end().finally(() => {
      process.exitCode = 1;
    });
  });