---
stack: [ASP.NET Core MVC, .NET 6, Entity Framework Core, SQL Server, Bootstrap, jQuery]
media:
  - image: ../../assets/images/bikeEstore3.png
    alt: Aeroad CFR AXS product page with price, description, color and frame size options
    caption: Choosing a color and frame size
  - image: ../../assets/images/bikeEstore1.png
    alt: Bike eStore home page with a cyclist banner and links to road, gravel and mountain bikes
    caption: Home page
  - image: ../../assets/images/bikeEstore2.png
    alt: Grail category page showing two gravel bikes side by side
    caption: Browsing a bike family
  - image: ../../assets/images/bikeEstore4.png
    alt: Cart for a logged-in shopper with one Grail CFR AXS and an order summary
    caption: Cart and order summary
---

This is a learning project with a catalog modeled on Canyon's road, gravel and mountain bikes. It isn't affiliated with Canyon, and payments are simulated.

## Features

- Browse bikes by category and family, with images for each color
- Product pages with color and size selection and stock per combination
- Shopping cart that works without an account and carries over when you log in
- Checkout with shipping address, simulated payment and order confirmation
- Order history for logged-in users
- Accounts through ASP.NET Core Identity, including password reset and two-factor authentication pages

## Known limitations

- **One shopper at a time:** the cart and checkout services are singletons that hold the current cart and order, so simultaneous visitors share them.
- **Simulated payment:** any card details in a valid format are accepted, and expired cards aren't rejected.
- **Stock isn't updated:** placing an order doesn't reduce inventory.
- **Fixed charges:** shipping is always $99 and tax is always 6%.
- **No automated tests.**
