# Bookshop API

The catalog in [router/books.json](router/books.json) uses the ten records from the [IBM starter catalog](https://github.com/ibm-developer-skills-network/expressBookReviews/blob/main/final_project/router/booksdb.js). The catalog keys serve as ISBNs in the lab. Accounts and reviews live in memory and reset when the server restarts.

## Run and test

Use Node.js 20 or later, npm, Bash, curl, and jq. From this directory, run:

```bash
npm ci --ignore-scripts
npm start
```

The server listens on port 5000 by default. Set `PORT` to use a different port. The tests start their own server on an available port and verify the cURL responses and concurrent Axios reads.

```bash
npm test
npm run evidence
```

`npm run evidence` saves the cURL commands and actual responses as `evidence/getallbooks.txt`, `getbooksbyISBN.txt`, `getbooksbyauthor.txt`, `getbooksbytitle.txt`, `getbookreview.txt`, `register.txt`, `login.txt`, `reviewadded.txt`, and `deletereview.txt`. The login command uses a temporary cookie jar for the review commands.

## API

| Method and path | Result |
| --- | --- |
| `GET /` | All books keyed by ISBN |
| `GET /isbn/:isbn` | One book |
| `GET /author/:author` | All books matching the author name |
| `GET /title/:title` | All books matching the title |
| `GET /review/:isbn` | Reviews for one book, keyed by username |
| `POST /register` | Create an account with JSON `username` and `password` |
| `POST /customer/login` | Sign in with JSON `username` and `password` and receive a session cookie |
| `PUT /customer/auth/review/:isbn` | Add or replace your review using JSON `review` or the `review` query parameter |
| `DELETE /customer/auth/review/:isbn` | Delete your review |

Author and title searches match case-insensitively and return an empty object when there are no matches. An unknown ISBN returns 404. Review writes require the cookie from login.

[router/general.js](router/general.js) exports the four Axios client functions. They call the running server and return response data. For example, run this in a second terminal while the server is running:

```bash
node -e 'const api = require("./router/general.js"); Promise.all([api.getAllBooks(), api.getBookByISBN(1), api.getBooksByAuthor("Unknown"), api.getBooksByTitle("Pride and Prejudice")]).then(console.log).catch(error => { console.error(error.message); process.exitCode = 1; });'
```

## Coursera submission

Use the nine API transcripts and [fork verification](evidence/githubrepo.txt) to answer the cURL prompts. Submit the [published general.js URL](evidence/general-url.txt) for the Axios prompt.

To refresh the fork evidence from this directory, run:

```bash
bash evidence/capture.sh --github nguyencongminh090/expressBookReviews
```
