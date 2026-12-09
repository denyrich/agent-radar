// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/// @title AgentRadar
/// @author Deny / gentrich.ai — entry for the Binance Agent ID Hackathon
/// @notice Agent ID-gated check-in + free-mint radar claim log.
///
///         A holder of a Binance Agent ID (SPACE ID ERC-721, non-transferable)
///         can check in at most once every 24 hours and can log each curated
///         free-mint radar item they claimed, once per (holder, mintId).
///         `mintId` is an off-chain curated-list id from the frontend; there
///         is NO on-chain validation of any mint, token, or market.
///
///         ------------------------------------------------------------------
///         DISCLAIMER — READ FIRST:
///         This product is NOT trading. It does NOT promise any return,
///         yield, profit, passive income, or financial gain of any kind.
///         It moves NO funds: it holds no BNB, no tokens, and no NFTs, it
///         has NO payable function, NO transfer function, and requests NO
///         token approval from anyone. It is a read/write activity log
///         gated by Agent ID ownership only.
///         ------------------------------------------------------------------
///
/// @dev Design guarantees (Binance Agent ID Hackathon red lines):
///      - NO owner, NO admin, NO pauser, NO upgrade path: fully immutable.
///      - NO value transfer, NO approval, NO asset movement of any kind.
///      - Agent ID gate is a pure `balanceOf` read on the official SPACE ID
///        Agent ID registry (ERC-721, non-transferable). No address is
///        hard-coded as an exception — including the deployer's.
///      - The registry address is set once in the constructor as `immutable`
///        and can never change. Mainnet: 0x60b9262456de011f7d15a54cdd8c48baaa8b022f.
///        Testnet deployments point at a mock registry (see MockAgentId.sol),
///        because the official registry is not deployed on BSC testnet.
interface IERC721Minimal {
    /// @notice Number of tokens held by `owner`.
    function balanceOf(address owner) external view returns (uint256);
}

/// @notice On-chain activity log for Agent ID holders: daily check-ins and
///         radar claim records. No funds, no admin, no upgrades.
contract AgentRadar {
    /// @notice Official SPACE ID Agent ID registry (ERC-721, non-transferable).
    /// @dev Set once at deploy time; immutable forever after.
    IERC721Minimal public immutable agentIdRegistry;

    /// @notice Minimum time between two check-ins of the same address.
    uint256 public constant CHECKIN_COOLDOWN = 1 days;

    /// @notice Timestamp of the last successful check-in per holder.
    mapping(address holder => uint256 timestamp) public lastCheckIn;

    /// @notice Total successful check-ins per holder.
    mapping(address holder => uint256 count) public checkInCount;

    /// @notice Total successful radar claims per holder.
    mapping(address holder => uint256 count) public claimCount;

    /// @notice Whether `holder` already claimed radar item `mintId`.
    mapping(address holder => mapping(uint256 mintId => bool claimed)) public hasClaimed;

    /// @notice Emitted on every successful daily check-in.
    event CheckIn(address indexed holder, uint256 timestamp);

    /// @notice Emitted on every successful radar claim.
    event RadarClaim(address indexed holder, uint256 indexed mintId, uint256 timestamp);

    /// @notice Caller holds no Agent ID in the official registry.
    error NotAgentIdHolder();

    /// @notice Check-in attempted before the 24h cooldown elapsed.
    /// @param nextAllowedAt Earliest timestamp a new check-in is accepted.
    error CheckInCooldownActive(uint256 nextAllowedAt);

    /// @notice This (holder, mintId) pair was already claimed.
    error AlreadyClaimed(uint256 mintId);

    /// @param registry_ Address of the Agent ID ERC-721 registry to read.
    ///        Mainnet (chain 56): 0x60b9262456de011f7d15a54cdd8c48baaa8b022f.
    constructor(address registry_) {
        require(registry_ != address(0), "AgentRadar: registry is zero address");
        agentIdRegistry = IERC721Minimal(registry_);
    }

    /// @notice Reverts unless `msg.sender` holds at least 1 Agent ID.
    modifier onlyAgentIdHolder() {
        if (agentIdRegistry.balanceOf(msg.sender) == 0) revert NotAgentIdHolder();
        _;
    }

    /// @notice Whether `account` holds at least 1 Agent ID.
    function hasAgentId(address account) external view returns (bool) {
        return agentIdRegistry.balanceOf(account) > 0;
    }

    /// @notice Total successful check-ins of `account`.
    function getCheckInCount(address account) external view returns (uint256) {
        return checkInCount[account];
    }

    /// @notice Total successful radar claims of `account`.
    function getClaimCount(address account) external view returns (uint256) {
        return claimCount[account];
    }

    /// @notice Daily check-in. At most once per 24 hours per address.
    /// @dev Agent ID holders only. Emits {CheckIn}.
    function checkIn() external onlyAgentIdHolder {
        uint256 last = lastCheckIn[msg.sender];
        if (last != 0 && block.timestamp < last + CHECKIN_COOLDOWN) {
            revert CheckInCooldownActive(last + CHECKIN_COOLDOWN);
        }
        lastCheckIn[msg.sender] = block.timestamp;
        checkInCount[msg.sender] += 1;
        emit CheckIn(msg.sender, block.timestamp);
    }

    /// @notice Log a radar claim for curated free-mint item `mintId`.
    /// @dev Agent ID holders only. One claim per (holder, mintId) — a
    ///      second claim of the same mintId reverts. `mintId` is an
    ///      off-chain curated-list id; it is recorded as given, never
    ///      validated on-chain. Emits {RadarClaim}.
    function claimRadar(uint256 mintId) external onlyAgentIdHolder {
        if (hasClaimed[msg.sender][mintId]) revert AlreadyClaimed(mintId);
        hasClaimed[msg.sender][mintId] = true;
        claimCount[msg.sender] += 1;
        emit RadarClaim(msg.sender, mintId, block.timestamp);
    }
}
