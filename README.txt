SMART CHEF - FINAL
==================
Folders:  backend/  (Node + Express + MongoDB)     frontend-ui/  (static website)

1) RUN ON YOUR COMPUTER  (one command)
   cd backend
   npm install
   copy .env.example to .env  and fill it in (MONGO_URI, JWT_SECRET, GOOGLE_API_KEY, RECIPE_API_KEY)
   npm start
   open http://localhost:5000        (the backend also serves the website)

2) GO LIVE
   A. BACKEND on Render (free)
      - Push the project to GitHub (the .gitignore keeps .env and node_modules out).
      - render.com -> New -> Web Service -> pick the repo
        Root Directory: backend   Build: npm install   Start: npm start
      - Environment variables: MONGO_URI, JWT_SECRET (16+ random characters), GOOGLE_API_KEY,
        RECIPE_API_KEY, NODE_ENV=production
        ADMIN_KEY (optional, 12+ characters, lets you read feedback)
      - MongoDB Atlas -> Network Access -> allow 0.0.0.0/0
      - Test:  <your-render-url>/api/health   ->  {"ok":true}
   B. FRONTEND on Vercel
      - Open frontend-ui/config.js and set   window.SC_API_URL = "https://YOUR-BACKEND.onrender.com";
      - vercel.com -> Add New Project -> Root Directory: frontend-ui -> Framework: Other -> Deploy
   C. LOCK IT DOWN (important)
      - On Render add   CLIENT_ORIGIN = https://YOUR-SITE.vercel.app
        (so only your website can call your API from a browser). Then redeploy the backend.

3) FEEDBACK
   Users send feedback from the "Feedback" section. It is stored in MongoDB (collection "feedbacks").
   To read it, set ADMIN_KEY on the server, then open it with a tool such as:
     curl -H "x-admin-key: YOUR_ADMIN_KEY" https://YOUR-BACKEND.onrender.com/api/feedback
   (or view the "feedbacks" collection in MongoDB Atlas -> Browse Collections)

4) SECURITY NOTES
   - Passwords are hashed (bcrypt). Login/signup, uploads, AI and feedback are rate limited.
   - Inputs are validated; server errors never show internal details; images limited to 5 MB.
   - Security headers are set on both servers (Vercel headers in frontend-ui/vercel.json).
   - Never commit your .env file or share your API keys. Rotate any key you have ever posted publicly.
   - Render's free plan sleeps after inactivity: the first request after a pause can take ~30 seconds.

5) CUSTOMISE
   Step photos & text: frontend-ui/site-config.js (images live in frontend-ui/assets/)
