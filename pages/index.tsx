import { useRouter } from "next/router";
import { useEffect } from "react";
import { useConnection } from "wagmi";

/**
 * Connected wallets land on their dashboard (/mypositions), other visitors on Get ZCHF (/mint).
 * The overview page (/overview) is reachable from the "More" menu.
 */
export default function MainPage() {
	const router = useRouter();
	const { isConnected } = useConnection();

	useEffect(() => {
		router.replace(isConnected ? "/mypositions" : "/mint");
	}, [isConnected, router]);

	return null;
}
