import { domain } from "@/lib/shared/util";
import React from "react";

export default function UpdateEmail({ username, token }: { username: string; token: string }) {
	return (
		<html lang="en">
			<head>
				<meta charSet="UTF-8" />
				<meta name="viewport" content="width=device-width, initial-scale=1.0" />
				<title>Confirm Email</title>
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

					.highlight {
						color: #395d79;
						font-weight: bold;
					}

					#container {
						max-width: 600px;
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
					}
		`}</style>
			</head>
			<body>
				<div id="container">
					<div id="logo" style={{ textAlign: "center", marginBottom: "20px" }}>
						<img src={`${domain()}/icon.ico`} alt="CTrade Logo" height="64" width="64" style={{ width: "64px", height: "64px" }} />
					</div>
					<h2>Confirm Email</h2>
					<p>
						Hello <span className="highlight">{username}</span>,
					</p>
					<p>You have choosen to add a new email address to your account.</p>
					<p>To confirm your new email address, please click the link below.</p>
					<div className="cta-button-parent" style={{ textAlign: "center" }}>
						<a href={`${domain()}/settings?token=${token}#personal-data`} id="confirm-button">
							Confirm email
						</a>
					</div>

					<p>
						Button not working? Try this link:{" "}
						<a href={`${domain()}/settings?token=${token}#personal-data`} className="highlight">
							{`${domain()}/settings?token=${token}#personal-data`}
						</a>
					</p>

					<p style={{ marginTop: "3em" }}>
						If you have any questions or need assistance, feel free to{" "}
						<a href={`${domain()}/support`} className="highlight">
							contact our support team
						</a>
						.
					</p>
					<p style={{ marginTop: "3em" }}>Happy trading!</p>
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
