# Twilio SMS API Setup Guide

This guide details how to configure Twilio Standard SMS or Twilio Verify Service in the backend environment.

---

### Step 1: Create a Twilio Account
1. Visit [Twilio's signup page](https://www.twilio.com/try-twilio).
2. Register a new trial/paid account.

### Step 2: Retrieve API Account Credentials
1. Open your **Twilio Console** home page.
2. In the **Project Info** section, locate and copy:

   * 

### Step 3: Choose Your SMS Delivery Method

#### Option A: Using Twilio Verify Service (Recommended)
1. In the console, search for **Verify** and select **Services** under the Verify menu.
2. Click **Create Service** and name it (e.g., `My New Verify Service`).

4. Set it in `.env` as `TWILIO_VERIFY_SERVICE_SID`.

#### Option B: Using Twilio Standard SMS Messaging
1. Navigate to **Phone Numbers** -> **Manage** -> **Active Numbers** and buy/provision a standard Twilio phone number (e.g., `+18885551234`).
2. Set it in `.env` as `TWILIO_PHONE_NUMBER`.

---

### Step 4: Configure the Environment Variables
1. Open the `.env` file in the root of the backend directory (`backend/.env`).
2. Add your credentials:
   ```env
 

### Step 5: Verify Mock Mode Fallback (Local Development)
1. If the Twilio credentials are not set in the `.env` file, the backend will automatically fallback to **Mock Mode**.
2. In Mock Mode, OTP codes are logged directly to the backend terminal console.
3. Look for logs like: `[MOCK SMS] Phone: +91XXXXXXXXXX | OTP: XXXXXX`.
