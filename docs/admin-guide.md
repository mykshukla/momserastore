# Mom's Era Store: admin guide

This guide is for the owner and staff who run the website. You need no technical knowledge.

The admin panel is at **www.momserastore.in/admin** (your own address). It works on a phone, a
tablet and a computer.

**Remember:** the website takes **enquiries**, not orders. Customers never pay on the website.
You confirm every order yourself by WhatsApp or phone.

---

## 1. Logging in

- Go to `/admin`, enter your **username** and **password**, and press **Log in**.
- New staff get a **first password** from the Owner. The first time, the panel asks you to
  choose your own password (at least 10 characters). The eye button next to a password shows what
  you typed.
- **Forgot password?** (on the login page): enter your username or email and you get an email
  with a link that works once, for 30 minutes. This needs an email address on your user and the
  site's mail server to be set up; otherwise ask an Owner to reset your password.
- After too many wrong passwords, logging in is blocked for a while (15 minutes to start with).
  Wait, or ask the Owner.
- You stay logged in for 12 hours (the Owner can change this). Press **Log out** at the bottom of
  the menu on a shared computer.

You only see the menu items your **role** allows. If you need more, ask the Owner.

## 2. Dashboard

The first page after login shows new enquiries, enquiries in progress, product and category
counts, the five latest enquiries, and buttons to **Add product**, **Add category** and **Review
new enquiries**.

If an email alert for an enquiry could not be sent, it is listed here with the reason. The
enquiry itself is always saved. Press **Send again** after fixing the email settings.

## 3. Enquiries

**Enquiries → All enquiries**

- **Search** by enquiry number (for example `ME-2026-00012`) or by part of the mobile number.
- **Filter** by status and by date, then press **Search**.
- **Export CSV** downloads exactly the enquiries in the list you are looking at (for Excel).
- Click an enquiry number to open it. You see the customer's details, the products they asked
  about, and the price **at the time they sent it** (prices you change later do not change old
  enquiries).

**Follow-up:**

- Change the **Status** and press **Save status**:
  New → Contacted → Discussion in progress → Converted / Not interested → Closed.
  These are only for your tracking. Changing them sends nothing to the customer.
- Add an **internal remark** (for example "Called, will confirm Friday"). Only staff see remarks.
  They show who wrote them and when, and cannot be edited later.

Staff without the "See full mobile number and email" right see numbers partly hidden.

## 4. Products

**Catalogue → Products**

- Use the search box (name or SKU), the filters and **Sort**, then press **Apply**.
- **Add product**: fill in the name, **selling price**, optional **MRP**, **minimum quantity**,
  category, availability and optional SKU and description. Press **Save as draft**.
  - **Details table** (optional): one row per line, written as `Label: value`, for example
    `Material: 100% cotton`. It is shown as a table under the product, with the minimum quantity.
  - The selling price must be at least ₹1. There is no maximum.
  - MRP, if you enter it, cannot be lower than the selling price.
  - The minimum quantity is the smallest number a customer can ask for, for this product only.
- On the next screen:
  - **Images**: choose a photo (JPG, PNG or WebP, up to 5 MB), write a short description of it
    (for example "Red steel bottle, side view"), and press **Upload image**. The first image is
    the main one; use **Move earlier / Move later** to change the order. Large photos are made
    smaller automatically.
  - **Variants** (optional): for colour, size or pack, add a type (Colour), a value (Red) and an
    optional extra price. Customers then choose one when they enquire.
  - **Publication**: **Publish** puts the product on the website. **Move to draft** or
    **Deactivate** hides it again at once.
  - **Show in**: tick **Featured** or **New arrivals** to show it in those home page sections.

## 5. Categories

**Catalogue → Categories**

- **New category**: enter a name. To make a **subcategory**, choose its parent under **Inside**.
  Only two levels are allowed (category → subcategory).
- **Move up / Move down** changes the order on the website.
- **Hide** removes the category **and all its products and subcategories** from the website,
  without changing the products. **Show** brings them all back.

## 6. Home page and pages

**Content → Home page**: the top bar text, the small label above the headline, the banner headline,
text and picture, the "bulk and return gifts" section, and the "Why Mom's Era" points.

- Put `*stars*` around words in the headline to show them in purple italic, for example
  `Everyday finds for *every family*`.
- Write each "Why" point on its own line as `Title: description`, for example
  `Small minimum quantities: most products start from one piece.`
- The top bar adds "Minimum enquiry ₹…" by itself when the minimum value is switched on.

Categories (with their product counts), price ranges, featured products and new arrivals appear on
the home page by themselves. The menu shows the first two categories in display order.

**Content → Pages**: About Us, Contact Us, Privacy Policy, Terms & Conditions, Shipping &
Delivery, and Return & Cancellation. Write the text in the box:

- Leave an empty line between paragraphs.
- Start a line with `## ` for a heading.
- Start a line with `- ` for a bullet point.

The four policy pages start with placeholder text. Please replace them with your real policies
before you share the website.

## 7. Settings

- **Business details**: WhatsApp number, phone, email and address. These appear in the website
  header and footer and on Contact Us. The WhatsApp number is also used by "Ask on WhatsApp".
- **Enquiry rules**:
  - **Minimum order value (MOV)**: the combined value an Enquiry List must reach before it can be
    sent (starts at ₹199). Untick "Check the minimum order value" to switch it off. Changes apply
    to the next enquiry.
  - **Products that can't be enquired about**: ticked availability statuses (Out of stock, to
    start with) can't be added to an Enquiry List.
- **Notifications**: the email address that receives new-enquiry alerts.
- **Price ranges**: the "Shop by price" buttons. Leave **To** empty for "and above". **Line above
  it** is the small text over the range, such as "Little treats" (optional).
- **SEO and social**: the short description search engines and shared links show.
- **Security**: how long people stay logged in, how many wrong passwords before a lockout, the
  lockout length, and how many enquiries one connection can send in 10 minutes.

## 8. People and rights (Owner)

Menus in the sidebar start closed: click a menu name to open it. Lists (users, products,
enquiries, roles, categories, logs) have a search box, filters, a "Rows" choice and page numbers.

**Administrator** menu:

- **Users**: **+ Add user** opens a form for name, username, mobile, email, role, address, city,
  state, pincode and a first password (give it to them privately; they change it at first login).
  Each row has **Edit**, **Deactivate** (or **Activate**) and **Delete**. Delete only works for
  someone added by mistake who never used the panel; anyone else can only be deactivated. On a
  user's page you can also change their role, reset their password or sign them out everywhere. Nobody can deactivate themselves, and there is always at least one active Owner.
- **Roles**: create your own roles (for example "Weekend helper") and choose what each can do.
- **Rights**: all roles and their rights on one screen.
- **Activity log**: who changed what, and when. It cannot be edited.
- **Login history**: every login attempt, successful or not.

The **Owner** role always has every right and cannot be changed.

## 9. Getting help

- Something looks wrong on the website? Check the product is **Published**, its category is
  **Shown**, and the availability is right.
- Enquiry emails not arriving? See the dashboard list and **Settings → Notifications**.
- For anything technical, give your developer `docs/runbook.md`.
