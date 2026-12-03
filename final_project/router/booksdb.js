const catalog = require('./books.json');

module.exports = Object.assign(Object.create(null), catalog);

for (const book of Object.values(module.exports)) {
  book.reviews = Object.assign(Object.create(null), book.reviews);
}
