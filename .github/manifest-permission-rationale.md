# Manifest permission rationale

## Added host permissions

- `https://www.aldi.us/*`
- `https://aldi.us/*`
- `https://shop.aldi.us/*`

A US shopper on Aldi was sent to `aldi.co.uk` because the extension only had permission to run on the UK host. These three hosts are the Aldi US storefront (including the apex host and the old `shop.aldi.us` address, which redirects to `aldi.us`). Sally needs them so the content script can search and add to the cart on the site the shopper already has open. No new API permission is added, and no other retailer host is added.
