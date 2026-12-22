import { Link, useNavigate } from "react-router-dom";
import Button from "../components/Button";
import Input from "../components/Input";
import Centered from "../layouts/Centered";
import { createRef, useState } from "react";

export default function AuthLogin() {
	const navigate = useNavigate();

	const [usernameWarning, setUsernameWarning] = useState("");
	const [passwordWarning, setPasswordWarning] = useState("");
	const [formError, setFormError] = useState("");
	const [isLoading, setLoading] = useState(false);
	const [submittable, setSubmittable] = useState(false);

	// Handle form submission
	const usernameRef = createRef<HTMLInputElement>();
	const passwordRef = createRef<HTMLInputElement>();

	const updateSubmittable = () =>
		setSubmittable(
			!!(usernameRef.current?.validity.valid && passwordRef.current?.validity.valid),
		);

	return (
		<Centered>
			<h1 className="self-center font-bold text-4xl">Log in to your account</h1>
			{formError && <span className="text-warning italic text-center">{formError}</span>}

			<form
				autoComplete="on"
				className="flex flex-col justify-center gap-2"
				onSubmit={async (event) => {
					event.preventDefault();

					// Wait for the request
					setLoading(true);

					const res = await fetch("/api/auth/login", {
						method: "POST",
						headers: {
							"Content-Type": "application/json",
						},
						body: JSON.stringify({
							username: usernameRef.current?.value,
							password: passwordRef.current?.value,
						}),
					});

					// Decide what to do after request
					if (res.status === 200) {
						// TODO: Continue to dashboard
						navigate("/");
					} else if (res.status === 400) {
						// Display request error
						const { message } = (await res.json()) as {
							code: number;
							message: string;
							success: false;
						};

						setFormError(message);
					} else {
						setFormError("An unknown error occurred");
					}

					setLoading(false);
				}}
			>
				<div className="flex flex-col gap-1">
					<div className="text-[0.875rem]/[1.2lh] flex gap-4">
						<label className="font-bold" htmlFor="username">
							Username
						</label>
						<span className="text-warning italic">{usernameWarning}</span>
					</div>
					<Input
						type="text"
						name="username"
						id="username"
						minLength={3}
						maxLength={16}
						pattern="^(?! )[\x20-\x7E]{3,16}(?<! )$"
						autoComplete="username"
						spellCheck={false}
						required
						ref={usernameRef}
						onInput={() => {
							if (
								usernameRef.current?.value !== "" &&
								usernameRef.current?.validity.valid === false
							) {
								setUsernameWarning(
									"Username must be between 3 and 16 characters long", // TODO: Make this more descriptive
								);
							} else {
								setUsernameWarning("");
							}

							updateSubmittable();
						}}
					/>
				</div>
				<div className="flex flex-col gap-1">
					<div className="text-[0.875rem]/[1.2lh] flex gap-4">
						<label className="font-bold" htmlFor="password">
							Password
						</label>
						<span className="text-warning italic">{passwordWarning}</span>
					</div>
					<Input
						type="password"
						name="password"
						id="password"
						minLength={6}
						autoComplete="current-password"
						spellCheck={false}
						required
						ref={passwordRef}
						onInput={() => {
							if (
								passwordRef.current?.value !== "" &&
								passwordRef.current?.validity.valid === false
							) {
								setPasswordWarning("Password must be longer than 6 characters");
							} else {
								setPasswordWarning("");
							}

							updateSubmittable();
						}}
					/>
				</div>

				<div className="grid grid-cols-2 gap-2">
					<Link to={"/signup"} className="flex-1">
						<Button className="w-full">Create Account</Button>
					</Link>

					<Button
						type="submit"
						id="submit"
						disabled={isLoading || !submittable}
						className="flex-1"
					>
						Login
					</Button>
				</div>
			</form>
		</Centered>
	);
}
