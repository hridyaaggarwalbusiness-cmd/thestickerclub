export function calculate(subtotal, t) {
  const shipping = subtotal >= t.threshold ? 0 : t.fee;
  const discount =
    subtotal < t.minimum
      ? 0
      : Math.min(
          subtotal,
          t.kind === "percent"
            ? Math.round((subtotal * t.amount) / 100)
            : t.amount,
        );
  return {
    subtotal,
    shipping,
    discount,
    // Merchant cost is independent of the amount collected from the customer.
    ...(!shipping && t.deliveryCost
      ? { deliveryCost: t.deliveryCost, freeFrom: t.fee ? t.threshold : 0 }
      : {}),
    ...(t.codFee ? { codFee: t.codFee } : {}),
    total: subtotal + shipping - discount + (t.codFee || 0),
  };
}
