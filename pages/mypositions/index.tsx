import Head from "next/head";
import MypositionsTable from "@components/PageMypositions/MypositionsTable";
import MyPositionsAmplifiedTable from "@components/PageMypositions/MyPositionsAmplifiedTable";
import MyPositionsChallengesTable from "@components/PageMypositions/MyPositionsChallengesTable";
import MyPositionsBidsTable from "@components/PageMypositions/MyPositionsBidsTable";
import MyPortfolioTotalsCard from "@components/PageMypositions/MyPortfolioTotalsCard";
import MyPortfolioHoldingsGrid from "@components/PageMypositions/MyPortfolioHoldingsGrid";
import { useRouter } from "next/router";
import { Address, isAddress, zeroAddress } from "viem";
import { normalizeAddress, shortenAddress } from "@utils";
import { useEffect, useState } from "react";
import { useSelector } from "react-redux";
import { RootState, store } from "../../redux/redux.store";
import { fetchPositionsList } from "../../redux/slices/positions.slice";
import { fetchChallengesList } from "../../redux/slices/challenges.slice";
import { fetchBidsList } from "../../redux/slices/bids.slice";
import { fetchSavings } from "../../redux/slices/savings.slice";
import AppTitle from "@components/AppTitle";
import AppCard from "@components/AppCard";
import AppLink from "@components/AppLink";
import ConnectWalletPrompt from "@components/ConnectWalletPrompt";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faCircleInfo } from "@fortawesome/free-solid-svg-icons";
import { useContractUrl } from "@hooks";
import { useConnection } from "wagmi";
import ReportsPositionsYearlyTable from "@components/PageReports/ReportsPositionsYearlyTable";
import { OwnerPositionDebt, OwnerPositionFees, OwnerPositionValueLocked } from "../report";
import { FRANKENCOIN_API_CLIENT } from "../../app.config";
import { ApiOwnerDebt, ApiOwnerValueLocked } from "@frankencoin/api";
import PersonalizedNotifications from "@components/PageMypositions/PersonalizedNotifications";

export default function Positions() {
	const { address } = useConnection();
	const router = useRouter();
	const paramAddr = router.query.address as Address;
	const overwrite: Address | undefined = isAddress(paramAddr) ? paramAddr : undefined;
	const account = overwrite ?? address ?? zeroAddress;
	const accountUrl = useContractUrl(account);

	const [isLoading, setLoading] = useState<boolean>(false);
	const [error, setError] = useState<string>("");

	const [ownerPositionFees, setOwnerPositionFees] = useState<OwnerPositionFees[]>([]);
	const [ownerPositionDebt, setOwnerPositionDebt] = useState<OwnerPositionDebt[]>([]);
	const [ownerPositionValueLocked, setOwnerPositionValueLocked] = useState<OwnerPositionValueLocked[]>([]);

	useEffect(() => {
		store.dispatch(fetchPositionsList());
		store.dispatch(fetchChallengesList());
		store.dispatch(fetchBidsList());
	}, []);

	const portfolioAccount = (overwrite || address || zeroAddress) as Address;

	useEffect(() => {
		if (portfolioAccount !== zeroAddress) {
			store.dispatch(fetchSavings(portfolioAccount));
		}
	}, [portfolioAccount]);

	useEffect(() => {
		if (address == undefined && overwrite == undefined) {
			setOwnerPositionFees([]);
			setOwnerPositionDebt([]);
			setError("");
			return;
		}

		setLoading(true);
		const fetcher = async () => {
			try {
				const responsePositionsFees = await FRANKENCOIN_API_CLIENT.get(`/positions/owner/${overwrite || address}/fees`);
				setOwnerPositionFees((responsePositionsFees.data as { t: number; f: string }[]).map((i) => ({ t: i.t, f: BigInt(i.f) })));

				const responsePositionsDebt = await FRANKENCOIN_API_CLIENT.get(`/positions/owner/${overwrite || address}/debt`);
				const debt = responsePositionsDebt.data as ApiOwnerDebt;

				const yearly: OwnerPositionDebt[] = Object.keys(debt).map((y) => ({
					y: Number(y),
					d: BigInt(debt[Number(y)]),
				}));

				setOwnerPositionDebt(yearly);

				const responsePositionsValueLocked = await FRANKENCOIN_API_CLIENT.get(`/prices/owner/${overwrite || address}/valueLocked`);
				const value = responsePositionsValueLocked.data as ApiOwnerValueLocked;

				const yearlyValue: OwnerPositionValueLocked[] = Object.keys(value).map((y) => ({
					y: Number(y),
					v: BigInt(value[Number(y)]),
				}));

				setOwnerPositionValueLocked(yearlyValue);

				// clear all errors
				setError("");
			} catch (error) {
				if (typeof error == "string") {
					setError(error);
				} else {
					setError("Something did not work correctly");
				}
			}
		};

		fetcher();
		setLoading(false);
	}, [address, overwrite]);

	const openPositions = useSelector((state: RootState) => state.positions.openPositions);
	const challengesList = useSelector((state: RootState) => state.challenges.list.list);
	const bidsList = useSelector((state: RootState) => state.bids.list.list);

	const accountLower = normalizeAddress(portfolioAccount);
	const hasPositions = portfolioAccount !== zeroAddress && openPositions.some((p) => normalizeAddress(p.owner) === accountLower);
	const hasChallenges = portfolioAccount !== zeroAddress && challengesList.some((c) => normalizeAddress(c.challenger) === accountLower);
	const hasBids = portfolioAccount !== zeroAddress && bidsList.some((b) => normalizeAddress(b.bidder) === accountLower);
	const hasYearly = ownerPositionDebt.length > 0 || ownerPositionFees.length > 0 || ownerPositionValueLocked.length > 0;

	const isWalletAttached = portfolioAccount !== zeroAddress;

	if (!isWalletAttached) {
		return (
			<>
				<Head>
					<title>Frankencoin - Dashboard</title>
				</Head>

				<AppTitle title="Dashboard" />

				<ConnectWalletPrompt
					description="Connect your wallet to see your positions, savings, FCS, and wallet balances."
					umamiEvent="wallet_connect_clicked_dashboard"
				/>
			</>
		);
	}

	const hasAnyActivity = hasPositions || hasChallenges || hasBids || hasYearly;

	return (
		<>
			<Head>
				<title>Frankencoin - Dashboard</title>
			</Head>

			<AppTitle title="Dashboard" />

			{overwrite && (
				<div className="mb-4 flex items-center gap-3 rounded-lg bg-card-content-primary p-4 text-text-secondary">
					<FontAwesomeIcon icon={faCircleInfo} className="h-5 w-5 flex-shrink-0 text-text-secondary" />
					<span>
						Showing the public view for positions owned by{" "}
						<AppLink className="" label={shortenAddress(overwrite)} href={accountUrl} external={true} /> and not the connected
						wallet.
					</span>
				</div>
			)}

			{/* Section Portfolio Overview */}
			<MyPortfolioTotalsCard account={portfolioAccount} />

			<MyPortfolioHoldingsGrid account={portfolioAccount} />

			{/* Section Amplified Positions */}
			<AppTitle title="Amplified Positions">
				<div className="text-text-secondary">
					Your positions in the <AppLink className="" label="Uniswap Amplifiers" href="/amplifier" />. Open the amplifier to
					manage them.
				</div>
			</AppTitle>

			<MyPositionsAmplifiedTable />

			{/* Section Personalized Notifications */}
			<PersonalizedNotifications overwrite={account} />

			{!hasAnyActivity && (
				<AppCard>
					<div className="text-text-primary font-medium">No activity yet</div>
					<div className="text-text-secondary text-sm">
						You don&apos;t have any positions, challenges, or bids yet. Visit{" "}
						<AppLink className="inline" label="Get ZCHF" href="/mint" /> to mint your first position.
					</div>
				</AppCard>
			)}

			{hasPositions && (
				<>
					<AppTitle title="Owned Positions">
						<div className="text-text-secondary">
							Open positions belonging to{" "}
							<AppLink className="" label={shortenAddress(account)} href={accountUrl} external={true} />.
						</div>
					</AppTitle>

					<MypositionsTable />
				</>
			)}

			{hasYearly && (
				<>
					<AppTitle title="Yearly Accounts">
						<div className="text-text-secondary">
							Open positions at the end of each year as well as interest paid. See also the{" "}
							<AppLink className="" label={"report page"} href={`/report?address=${overwrite ?? address ?? zeroAddress}`} />.
						</div>
					</AppTitle>

					<ReportsPositionsYearlyTable
						address={overwrite ?? address ?? zeroAddress}
						ownerPositionFees={ownerPositionFees}
						ownerPositionDebt={ownerPositionDebt}
						ownerPositionValueLocked={ownerPositionValueLocked}
					/>
				</>
			)}

			{hasChallenges && (
				<>
					<AppTitle title="Initiated Challenges">
						<div className="text-text-secondary">Challenges you have launched against positions.</div>
					</AppTitle>

					<MyPositionsChallengesTable />
				</>
			)}

			{hasBids && (
				<>
					<AppTitle title="Your Bids">
						<div className="text-text-secondary">Bids you have placed on collateral auctions.</div>
					</AppTitle>

					<MyPositionsBidsTable />
				</>
			)}
		</>
	);
}
