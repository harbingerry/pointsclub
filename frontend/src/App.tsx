import { useState } from "react";
import { useAccount, useReadContract, useWriteContract, useWaitForTransactionReceipt } from "wagmi";
import { ConnectButton } from "@rainbow-me/rainbowkit";
import { parseEther } from "viem";

const ADDR = import.meta.env.VITE_CONTRACT_ADDRESS as `0x${string}`;
const ACCENT = "#e879f9";

const ABI = [
  { name: "earnPoints", type: "function", stateMutability: "payable", inputs: [], outputs: [] },
  { name: "redeem", type: "function", stateMutability: "nonpayable", inputs: [{ name: "rewardId", type: "uint256" }], outputs: [] },
  { name: "addReward", type: "function", stateMutability: "nonpayable", inputs: [{ name: "name", type: "string" }, { name: "description", type: "string" }, { name: "pointsCost", type: "uint256" }], outputs: [] },
  { name: "getReward", type: "function", stateMutability: "view", inputs: [{ name: "id", type: "uint256" }], outputs: [{ type: "tuple", components: [{ name: "name", type: "string" }, { name: "description", type: "string" }, { name: "pointsCost", type: "uint256" }, { name: "totalRedeemed", type: "uint256" }, { name: "active", type: "bool" }] }] },
  { name: "points", type: "function", stateMutability: "view", inputs: [{ name: "addr", type: "address" }], outputs: [{ type: "uint256" }] },
  { name: "totalEarned", type: "function", stateMutability: "view", inputs: [{ name: "addr", type: "address" }], outputs: [{ type: "uint256" }] },
  { name: "getMyRedeemed", type: "function", stateMutability: "view", inputs: [], outputs: [{ type: "uint256[]" }] },
  { name: "totalRewards", type: "function", stateMutability: "view", inputs: [], outputs: [{ type: "uint256" }] },
  { name: "admin", type: "function", stateMutability: "view", inputs: [], outputs: [{ type: "address" }] },
] as const;

const s: Record<string, React.CSSProperties> = {
  page: { minHeight: "100vh", background: "#080b14", color: "#e2e8f0", fontFamily: "Inter,sans-serif", padding: "24px" },
  header: { display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 32 },
  title: { fontSize: 24, fontWeight: 700, color: ACCENT },
  tabs: { display: "flex", gap: 8, marginBottom: 24 },
  tab: (a: boolean) => ({ padding: "8px 20px", borderRadius: 8, border: "none", cursor: "pointer", background: a ? ACCENT : "#1e2533", color: a ? "#000" : "#94a3b8", fontWeight: 600 }),
  card: { background: "#111827", borderRadius: 12, padding: 20, marginBottom: 16, border: "1px solid #1e2533" },
  label: { display: "block", fontSize: 13, color: "#94a3b8", marginBottom: 6 },
  input: { width: "100%", background: "#1e2533", border: "1px solid #374151", borderRadius: 8, padding: "10px 14px", color: "#e2e8f0", fontSize: 14, boxSizing: "border-box" as const, marginBottom: 14 },
  btn: { background: ACCENT, color: "#000", border: "none", borderRadius: 8, padding: "10px 20px", fontWeight: 700, cursor: "pointer", fontSize: 14, marginRight: 8 },
};

function RewardCard({ id }: { id: bigint }) {
  const { address } = useAccount();
  const { data } = useReadContract({ address: ADDR, abi: ABI, functionName: "getReward", args: [id] });
  const { data: myPoints } = useReadContract({ address: ADDR, abi: ABI, functionName: "points", args: [address ?? "0x0000000000000000000000000000000000000000"] });
  const { writeContract, data: hash, isPending } = useWriteContract();
  const { isLoading } = useWaitForTransactionReceipt({ hash });
  if (!data) return null;
  const [name, description, pointsCost, totalRedeemed, active] = data as [string, string, bigint, bigint, boolean];
  const canAfford = myPoints !== undefined && (myPoints as bigint) >= pointsCost;
  return (
    <div style={{ ...s.card, opacity: active ? 1 : 0.5 }}>
      <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 6 }}>
        <span style={{ fontWeight: 700 }}>{name}</span>
        <span style={{ color: ACCENT, fontWeight: 700 }}>{pointsCost.toString()} pts</span>
      </div>
      <div style={{ fontSize: 13, color: "#94a3b8", marginBottom: 8 }}>{description}</div>
      <div style={{ fontSize: 12, color: "#64748b", marginBottom: 10 }}>Redeemed {totalRedeemed.toString()} times</div>
      {active && (
        <button style={{ ...s.btn, opacity: (!canAfford || isPending || isLoading) ? 0.5 : 1 }} onClick={() => writeContract({ address: ADDR, abi: ABI, functionName: "redeem", args: [id] })} disabled={!canAfford || isPending || isLoading}>
          {isPending || isLoading ? "Redeeming..." : canAfford ? "Redeem" : "Not enough points"}
        </button>
      )}
    </div>
  );
}

export default function App() {
  const { isConnected, address } = useAccount();
  const [tab, setTab] = useState<"rewards" | "earn" | "admin">("rewards");
  const [earnAmt, setEarnAmt] = useState("0.01");
  const [rewForm, setRewForm] = useState({ name: "", description: "", points: "100" });
  const { writeContract, data: hash, isPending } = useWriteContract();
  const { isLoading: confirming } = useWaitForTransactionReceipt({ hash });
  const { data: myPoints } = useReadContract({ address: ADDR, abi: ABI, functionName: "points", args: [address ?? "0x0000000000000000000000000000000000000000"] });
  const { data: totalEarned } = useReadContract({ address: ADDR, abi: ABI, functionName: "totalEarned", args: [address ?? "0x0000000000000000000000000000000000000000"] });
  const { data: totalRewards } = useReadContract({ address: ADDR, abi: ABI, functionName: "totalRewards" });
  const { data: adminAddr } = useReadContract({ address: ADDR, abi: ABI, functionName: "admin" });
  const isAdmin = address?.toLowerCase() === (adminAddr as string)?.toLowerCase();
  const rewardIds = Array.from({ length: Number(totalRewards ?? 0) }, (_, i) => BigInt(i));

  return (
    <div style={s.page}>
      <div style={s.header}>
        <div><div style={s.title}>🎯 PointsClub</div><div style={{ fontSize: 13, color: "#64748b" }}>Earn and redeem points on-chain</div></div>
        <ConnectButton />
      </div>
      {isConnected && (
        <div style={{ ...s.card, background: "#0f172a", marginBottom: 24, display: "flex", gap: 24 }}>
          <div><div style={{ fontSize: 12, color: "#64748b" }}>Current Points</div><div style={{ fontSize: 28, fontWeight: 700, color: ACCENT }}>{myPoints?.toString() ?? 0}</div></div>
          <div><div style={{ fontSize: 12, color: "#64748b" }}>Total Earned</div><div style={{ fontSize: 28, fontWeight: 700, color: "#94a3b8" }}>{totalEarned?.toString() ?? 0}</div></div>
        </div>
      )}
      {!isConnected ? <div style={{ textAlign: "center", padding: 60, color: "#64748b" }}>Connect wallet to earn points</div> : (
        <>
          <div style={s.tabs}>
            <button style={s.tab(tab === "rewards")} onClick={() => setTab("rewards")}>Rewards</button>
            <button style={s.tab(tab === "earn")} onClick={() => setTab("earn")}>Earn Points</button>
            {isAdmin && <button style={s.tab(tab === "admin")} onClick={() => setTab("admin")}>Admin</button>}
          </div>
          {tab === "rewards" && <div>{rewardIds.length ? rewardIds.map(id => <RewardCard key={id.toString()} id={id} />) : <div style={{ color: "#64748b", padding: 20 }}>No rewards yet</div>}</div>}
          {tab === "earn" && (
            <div style={s.card}>
              <div style={{ fontSize: 16, fontWeight: 700, marginBottom: 8 }}>Earn 1 point per 0.0001 ETH spent</div>
              <div style={{ fontSize: 13, color: "#94a3b8", marginBottom: 20 }}>Send ETH to earn points instantly</div>
              <label style={s.label}>Amount (ETH)</label>
              <input type="number" style={s.input} value={earnAmt} onChange={e => setEarnAmt(e.target.value)} step="0.001" />
              <div style={{ fontSize: 13, color: ACCENT, marginBottom: 14 }}>You will earn ~{Math.floor(parseFloat(earnAmt || "0") * 10000)} points</div>
              <button style={{ ...s.btn, opacity: (isPending || confirming) ? 0.6 : 1 }} onClick={() => writeContract({ address: ADDR, abi: ABI, functionName: "earnPoints", value: parseEther(earnAmt || "0") })} disabled={isPending || confirming}>
                {isPending || confirming ? "Earning..." : "Earn Points"}
              </button>
            </div>
          )}
          {tab === "admin" && isAdmin && (
            <div style={s.card}>
              <div style={{ fontWeight: 700, marginBottom: 16 }}>Add Reward</div>
              <label style={s.label}>Name</label>
              <input style={s.input} value={rewForm.name} onChange={e => setRewForm({ ...rewForm, name: e.target.value })} placeholder="Premium Badge" />
              <label style={s.label}>Description</label>
              <input style={s.input} value={rewForm.description} onChange={e => setRewForm({ ...rewForm, description: e.target.value })} placeholder="Exclusive premium member badge" />
              <label style={s.label}>Points Cost</label>
              <input type="number" style={s.input} value={rewForm.points} onChange={e => setRewForm({ ...rewForm, points: e.target.value })} />
              <button style={s.btn} onClick={() => writeContract({ address: ADDR, abi: ABI, functionName: "addReward", args: [rewForm.name, rewForm.description, BigInt(rewForm.points || "100")] })}>Add Reward</button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
