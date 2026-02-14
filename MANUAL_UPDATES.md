# Manual OTA Update Workflow

Follow these steps to update your app without using the Play Store or Expo's cloud services.

## Prerequisites
- You must have a GitHub account.
- Update the `url` in `app.json` to: `https://kourennn.github.io/vispace-updates/expo-updates.json` (I have already done this for you!).

## Step 1: Prepare the Update
I have already generated the update files in the `mobile-app/dist` folder on your computer.

## Step 2: Upload to GitHub
1.  Go to your repository: `https://github.com/kourennn/vispace-updates`.
2.  Click **Add file** -> **Upload files**.
3.  **IMPORTANT:** Drag and drop the **contents** of the `dist` folder (everything inside it) into the GitHub window.
4.  Commit the changes.

## Step 3: Enable GitHub Pages
1.  Go to **Settings** -> **Pages** in your GitHub repository.
2.  Under **Build and deployment** -> **Source**, select **Deploy from a branch**.
3.  Select the **main** branch and **/ (root)** folder.
4.  Click **Save**.

## Step 4: Verifying
- Wait a minute for GitHub to deploy.
- Try to visit `https://kourennn.github.io/vispace-updates/metadata.json` in your browser. If you see code, it's working!
- Open your app. It will now automatically download any new code you upload to this repository.

---
> [!TIP]
> **Hosting for free?** You can use **GitHub Pages** for this! Just create a repository, upload the `dist` folder, and your URL will be `https://your-username.github.io/your-repo-name`.
