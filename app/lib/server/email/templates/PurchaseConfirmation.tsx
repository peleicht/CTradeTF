import { domain, formatCentsToDollar } from "@/lib/shared/util";
import { ISale } from "@/types";

export default function PurchaseConfirmation({ name, token, order }: { name: string; token: string; order: ISale }) {
	return (
		<html lang="en">
			<head>
				<meta charSet="UTF-8" />
				<meta name="viewport" content="width=device-width, initial-scale=1.0" />
				<title>Confirm your Order</title>
				<style>{`
						body {
							font-family: Inter, sans-serif;
							background-color: #f4f4f4;
							margin: 0;
							padding: 0;
						}
	
						h2 {
							color: #333333;
						}
	
						p {
							color: #666666;
						}

						td {
							text-align: center;
							vertical-align: middle;
						}
	
						.highlight {
							color: #395d79;
							font-weight: bold;
						}

						.spacer {
							margin-top: 3em;
						}
	
						#container {
							max-width: 900px;
							margin: 20px auto;
							background-color: #ffffff;
							padding: 20px;
							border-radius: 8px;
							box-shadow: 0 0 10px rgba(0, 0, 0, 0.1);
						}
	
						#logo {
							text-align: center;
							margin-bottom: 20px;
						}
	
						#confirm-button {
							display: inline-block;
							padding: 10px 20px;
							background-color: #395d79;
							color: #ffffff;
							text-decoration: none;
							border-radius: 5px;
							min-width: 50%;
						}
			`}</style>
			</head>
			<body>
				<div id="container">
					<div id="logo" style={{ textAlign: "center" }}>
						<img src={`${domain()}/icon.ico`} alt="CTrade Logo" height="64" width="64" style={{ width: "64px", height: "64px" }} />
					</div>

					{/* Phishing warning */}
					<div style={{ borderLeft: "0.25rem solid #f59e0b", padding: "1px", backgroundColor: "#fef3c7", borderRadius: "6px" }}>
						<div style={{ marginLeft: "1rem" }}>
							<p style={{ fontSize: "0.875rem", fontWeight: "500", color: "#92400e" }}>Beware of scams!</p>
							<div style={{ marginTop: "0.5rem", fontSize: "0.875rem", lineHeight: "0.8", color: "#6b7280" }}>
								<p>
									Is someone pressuring you into making this purchase? Steam and CTrade employees will <u>never</u> ask you for money or items.
								</p>
								<p>
									If this applies to you, contact the real Steam support team at{" "}
									<a href="https://help.steampowered.com/en/wizard/help" className="highlight">
										help.steampowered.com
									</a>
									.
								</p>
							</div>
						</div>
					</div>

					{/* Confirmation */}
					<h2 className="spacer">Confirm your Purchase</h2>
					<p>
						Hello <span className="highlight">{name}</span>,
					</p>
					<p>You have recently made a purchase on our website. We would like to confirm that this was you.</p>
					<p>To confirm your purchase, please click the button below.</p>
					<div style={{ textAlign: "center" }}>
						<a href={`${domain()}/confirm/order?order_id=${order._id.toString()}&token=${token}`} id="confirm-button">
							Confirm Purchase
						</a>
					</div>

					<p style={{ opacity: 0.8 }}>
						Button not working? Try this link:{" "}
						<a href={`${domain()}/confirm/order?order_id=${order._id.toString()}&token=${token}`} className="highlight">
							{`${domain()}/confirm/order?order_id=${order._id.toString()}&token=${token}`}
						</a>
					</p>

					{/* Breakdown */}
					<p className="spacer">Order details:</p>
					<table style={{ width: "100%" }}>
						<thead>
							<tr>
								<th></th>
								<th>Item</th>
								<th>Price</th>
							</tr>
						</thead>
						<tbody>
							{order.items.map((item, i) => (
								<tr key={i}>
									<td>{item.item.img ? <img src={item.item.img} alt="Item image" width="64" height="64" /> : <div />}</td>
									<td>
										<span>
											{item.ids.length > 1 ? item.ids.length + "x " : ""} {item.item.name}
										</span>
									</td>
									<td>{formatCentsToDollar(item.price_per_item * item.ids.length)}</td>
								</tr>
							))}
						</tbody>
						<tfoot>
							<tr>
								<td></td>
								<td>Total:</td>
								<td>{formatCentsToDollar(order.cents)}</td>
							</tr>
						</tfoot>
					</table>

					{/* Cancel order */}
					<p className="spacer">
						This wasn't you? Someone else has access to your PayPal account!
						<br />
						Immediately change your PayPal credentials and scan your computer for viruses.
					</p>
					<p>
						You can cancel your order by clicking here:{" "}
						<a href={`${domain()}/confirm/order?order_id=${order._id.toString()}&token=${token}&cancel=1`} className="highlight">
							{`${domain()}/confirm/order?order_id=${order._id.toString()}&token=${token}&cancel=1`}
						</a>
					</p>

					{/* Support */}
					<p className="spacer">
						If you have any questions or need assistance, feel free to{" "}
						<a href={`${domain()}/support`} className="highlight">
							contact our support team
						</a>
						.
					</p>
					<p className="spacer">Happy trading!</p>
					<p>
						Best regards,
						<br />
						CTrade Team
					</p>
				</div>
			</body>
		</html>
	);
}
