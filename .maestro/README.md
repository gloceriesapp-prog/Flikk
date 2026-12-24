# Maestro flows

Customer app, staging or a local backend only. The account must be signed in, have a delivery address and be a new customer with the welcome offer on.

```sh
maestro test .maestro/welcome-home-card.yaml .maestro/welcome-cart.yaml
```

The cart flow stops before payment. It needs a product priced below step 1's minimum: pass its search text with `-e PRODUCT=...`.
