# Publish with GitHub Pages
1. Create a GitHub repository (Pages on a private repository needs a paid plan).
2. In this folder: `git init -b main`, `git add .`, check with `git status` that `.env` is not listed, then `git commit -m "Initial commit"`, `git remote add origin <your-repo-url>`, `git push -u origin main`.
3. Repository Settings > Pages > Source: **GitHub Actions**.
4. Settings > Secrets and variables > Actions > **Variables**: add `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY`. Never add the service_role key.
5. Actions tab: run "Test and deploy" (or push again). Copy the page URL, normally `https://USER.github.io/REPO/`.
6. Supabase > Authentication > URL Configuration: set Site URL to that URL and add it to Redirect URLs. Keep `http://localhost:5173/` in Redirect URLs for local work.
7. Google Cloud client: add `https://USER.github.io` to Authorized JavaScript origins. The redirect URI stays the Supabase callback.
8. While the Google app is in Testing, only listed test users can sign in. Publish it in Google Auth Platform before inviting others.
