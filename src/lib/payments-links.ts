// Ota-ona "To'lash" tugmasi uchun Click va Payme checkout havolalari.

export function paymeCheckoutUrl(studentId: string, amountSom: number): string | null {
  const merchant = process.env.PAYME_MERCHANT_ID;
  if (!merchant) return null;
  const base = process.env.PAYME_TEST_MODE === "true" ? "https://test.paycom.uz" : "https://checkout.paycom.uz";
  const params = `m=${merchant};ac.student_id=${studentId};a=${Math.round(amountSom * 100)};l=uz`;
  return `${base}/${Buffer.from(params).toString("base64")}`;
}

export function clickCheckoutUrl(studentId: string, amountSom: number): string | null {
  const service = process.env.CLICK_SERVICE_ID;
  const merchant = process.env.CLICK_MERCHANT_ID;
  if (!service || !merchant) return null;
  const q = new URLSearchParams({
    service_id: service,
    merchant_id: merchant,
    amount: String(Math.round(amountSom)),
    transaction_param: studentId,
    return_url: `${process.env.NEXT_PUBLIC_APP_URL ?? ""}/parent`,
  });
  return `https://my.click.uz/services/pay?${q.toString()}`;
}
