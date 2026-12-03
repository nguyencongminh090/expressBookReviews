const express = require('express');
const books = require('./booksdb.js');
const { register } = require('./auth_users.js');
const general = express.Router();
const defaultBaseURL = process.env.BOOKSHOP_URL || 'http://127.0.0.1:5000';

general.post('/register', register);

general.get('/', (req, res) => {
  res.json(books);
});

general.get('/isbn/:isbn', (req, res) => {
  const book = books[req.params.isbn];
  if (!book) return res.status(404).json({ message: 'Book not found.' });
  return res.json(book);
});

function matchingBooks(field, value) {
  const search = value.trim().toLowerCase();
  return Object.fromEntries(
    Object.entries(books).filter(([, book]) => book[field].toLowerCase() === search)
  );
}

general.get('/author/:author', (req, res) => {
  res.json(matchingBooks('author', req.params.author));
});

general.get('/title/:title', (req, res) => {
  res.json(matchingBooks('title', req.params.title));
});

general.get('/review/:isbn', (req, res) => {
  const book = books[req.params.isbn];
  if (!book) return res.status(404).json({ message: 'Book not found.' });
  return res.json(book.reviews);
});

// The Axios client calls the public API from a separate process.
function getAllBooks(baseURL = defaultBaseURL) {
  const axios = require('axios');
  return axios.get('/', { baseURL, timeout: 5000 }).then(({ data }) => data);
}

async function getBookByISBN(isbn, baseURL = defaultBaseURL) {
  const axios = require('axios');
  const { data } = await axios.get(`/isbn/${encodeURIComponent(isbn)}`, { baseURL, timeout: 5000 });
  return data;
}

async function getBooksByAuthor(author, baseURL = defaultBaseURL) {
  const axios = require('axios');
  const { data } = await axios.get(`/author/${encodeURIComponent(author)}`, { baseURL, timeout: 5000 });
  return data;
}

async function getBooksByTitle(title, baseURL = defaultBaseURL) {
  const axios = require('axios');
  const { data } = await axios.get(`/title/${encodeURIComponent(title)}`, { baseURL, timeout: 5000 });
  return data;
}

module.exports = { general, getAllBooks, getBookByISBN, getBooksByAuthor, getBooksByTitle };
