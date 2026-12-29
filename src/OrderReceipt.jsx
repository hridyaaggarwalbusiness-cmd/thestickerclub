import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Printer, ReceiptText, X } from "lucide-react";
import { originals } from "./catalog";
import "./receipt.css";

const money = (amount) => "₹" + amount.toLocaleString("en-IN");
const date = new Intl.DateTimeFormat("en-IN", {
  timeZone: "Asia/Kolkata",
  year: "numeric",
  month: "short",
  day: "numeric",
});
const methods = { cod: "Cash on delivery", upi: "UPI", stripe: "Card" };

// The original order ID is also the receipt number. Only use the checkout
// snapshot shared by both readers. Never copy the admin's order object into a
// print document, or look up current prices, discounts or payment records.
function ReceiptSheet({ order, sample }) {
  const { id, email, created, method, items, bill, code } = order;
  // The realtime database can return lines in a different order from checkout.
  const lines = [...items].sort((a, b) =>
    a.id === b.id ? a.size - b.size : a.id < b.id ? -1 : 1,
  );
  return (
    <article className="receiptSheet">
      <div className="receiptBrand">
        <img alt="" width="42" height="42" src="/mark.svg" />
        Stickiverse
        <span>INR</span>
      </div>
      <h2>{sample ? "Sample order receipt" : "Order receipt"}</h2>
      <div className="receiptRef">Order {id}</div>
      <div className="receiptMeta">
        <div>
          Order date<strong>{date.format(new Date(created))}</strong>
        </div>
        <div>
          Payment method<strong>{methods[method] || "Online"}</strong>
        </div>
        {email && (
          <div>
            Checkout email<strong>{email}</strong>
          </div>
        )}
      </div>
      <table aria-label="Ordered stickers">
        <thead>
          <tr>
            <th scope="col">Item</th>
            <th scope="col">Qty</th>
            <th scope="col">Amount</th>
          </tr>
        </thead>
        <tbody>
          {lines.map((line) => (
            <tr key={line.id + ":" + line.size}>
              <td>
                {line.name ||
                  originals.find((p) => p.id === line.id)?.name ||
                  line.id}
                <small>
                  {line.designNumber && "Model #" + line.designNumber + " · "}
                  {line.size ? line.size + " cm · " : ""}
                  {money(line.unit)} each
                </small>
              </td>
              <td>{line.qty}</td>
              <td>{money(line.qty * line.unit)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="receiptSummary">
        <div>
          Subtotal<span>{money(bill.subtotal)}</span>
        </div>
        {!!bill.discount && (
          <div>
            Discount{code && " · " + code}
            <span>−{money(bill.discount)}</span>
          </div>
        )}
        <div>
          Shipping<span>{money(bill.shipping)}</span>
        </div>
        {!!bill.codFee && (
          <div>
            COD convenience fee<span>{money(bill.codFee)}</span>
          </div>
        )}
        <div className="receiptTotal">
          Order total<span>{money(bill.total)}</span>
        </div>
        <div className="receiptNote">
          This receipt records the original order. It does not confirm payment
          or serve as a GST invoice.
        </div>
      </div>
    </article>
  );
}

function Viewer({ order, sample, close }) {
  const ref = useRef(null);
  useEffect(() => {
    const dialog = ref.current;
    dialog.showModal();
    document.documentElement.classList.add("receiptOpen");
    return () => {
      document.documentElement.classList.remove("receiptOpen");
      dialog.close();
    };
  }, []);
  const sheet = <ReceiptSheet order={order} sample={sample} />;
  return createPortal(
    <>
      <dialog
        className="receiptViewer"
        ref={ref}
        aria-label="Order receipt"
        onCancel={(event) => {
          event.stopPropagation();
          close();
        }}
        onClick={(event) => {
          if (event.target === ref.current) close();
        }}
      >
        <div className="receiptTools">
          <button type="button" onClick={() => window.print()}>
            <Printer size={17} />
            Print / Save PDF
          </button>
          <button type="button" aria-label="Close receipt" onClick={close}>
            <X size={19} />
          </button>
        </div>
        {sheet}
      </dialog>
      {/* Print in normal document flow so long orders span pages, outside
          both modal scrollers and without private admin or other order data. */}
      <div className="receiptPrint" aria-hidden="true">
        {sheet}
      </div>
    </>,
    document.body,
  );
}

export default function OrderReceipt({ order, sample = false }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        className="viewReceipt"
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
      >
        <ReceiptText size={17} />
        View receipt
      </button>
      {open && (
        <Viewer order={order} sample={sample} close={() => setOpen(false)} />
      )}
    </>
  );
}
