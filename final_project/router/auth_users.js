const express = require('express');
const jwt = require('jsonwebtoken');
const cookie = require('cookie');
const { randomBytes, scrypt, timingSafeEqual } = require('node:crypto');
const { promisify } = require('node:util');
const books = require('./booksdb.js');

const authenticated = express.Router();
const hashPassword = promisify(scrypt);
const users = new Map();
const secret = randomBytes(32);
const sessionCookie = 'bookshop_session';
const sessionSeconds = 3600;

function isValid(username) {
  return typeof username === 'string' && username.trim() === username &&
    username.length > 0 && username.length <= 100;
}

function isValidPassword(password) {
  return typeof password === 'string' && password.length > 0 && password.length <= 1024;
}

async function register(req, res, next) {
  const { username, password } = req.body ?? {};
  if (!isValid(username) || !isValidPassword(password)) {
    return res.status(400).json({ message: 'A valid username and password are required.' });
  }

  try {
    const salt = randomBytes(16);
    const hash = await hashPassword(password, salt, 64);
    // Recheck after hashing so concurrent registrations cannot replace an account.
    if (users.has(username)) {
      return res.status(409).json({ message: 'Username is already registered.' });
    }
    users.set(username, { salt, hash });
    return res.status(201).json({ message: 'User successfully registered.' });
  } catch (error) {
    return next(error);
  }
}

authenticated.post('/login', async (req, res, next) => {
  const { username, password } = req.body ?? {};
  if (!isValid(username) || !isValidPassword(password)) {
    return res.status(400).json({ message: 'A valid username and password are required.' });
  }

  try {
    const user = users.get(username);
    if (!user || !timingSafeEqual(user.hash, await hashPassword(password, user.salt, 64))) {
      return res.status(401).json({ message: 'Invalid username or password.' });
    }

    const token = jwt.sign({}, secret, {
      algorithm: 'HS256',
      subject: username,
      expiresIn: sessionSeconds
    });
    res.cookie(sessionCookie, token, {
      httpOnly: true,
      sameSite: 'lax',
      secure: req.secure,
      path: '/customer',
      maxAge: sessionSeconds * 1000
    });
    return res.json({ message: 'Login successful.' });
  } catch (error) {
    return next(error);
  }
});

authenticated.use('/auth', (req, res, next) => {
  const token = cookie.parse(req.get('Cookie') || '')[sessionCookie];
  if (token) {
    try {
      req.username = jwt.verify(token, secret, { algorithms: ['HS256'] }).sub;
    } catch {
      return res.status(401).json({ message: 'Please log in again.' });
    }
    return next();
  }
  return res.status(401).json({ message: 'Please log in to manage reviews.' });
});

authenticated.put('/auth/review/:isbn', (req, res) => {
  const book = books[req.params.isbn];
  if (!book) return res.status(404).json({ message: 'Book not found.' });

  const review = req.body?.review ?? req.query.review;
  if (typeof review !== 'string' || !review.trim()) {
    return res.status(400).json({ message: 'A nonempty review is required.' });
  }

  const updated = Object.hasOwn(book.reviews, req.username);
  book.reviews[req.username] = review.trim();
  return res.json({
    message: updated ? 'Review updated.' : 'Review added.',
    reviews: book.reviews
  });
});

authenticated.delete('/auth/review/:isbn', (req, res) => {
  const book = books[req.params.isbn];
  if (!book) return res.status(404).json({ message: 'Book not found.' });

  if (!Object.hasOwn(book.reviews, req.username)) {
    return res.status(404).json({ message: 'You have no review for this book.' });
  }

  delete book.reviews[req.username];
  return res.json({ message: 'Review deleted.', reviews: book.reviews });
});

module.exports = { authenticated, register };
