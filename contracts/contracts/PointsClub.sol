// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

contract PointsClub {
    address public admin;

    struct Reward {
        string name;
        string description;
        uint256 pointsCost;
        uint256 totalRedeemed;
        bool active;
    }

    Reward[] public rewards;
    mapping(address => uint256) public points;
    mapping(address => uint256[]) private redeemedRewards;
    mapping(address => uint256) public totalEarned;

    constructor() { admin = msg.sender; }

    function addReward(string calldata name, string calldata description, uint256 pointsCost) external {
        require(msg.sender == admin, "Admin only");
        rewards.push(Reward(name, description, pointsCost, 0, true));
    }

    function grantPoints(address user, uint256 amount) external {
        require(msg.sender == admin, "Admin only");
        points[user] += amount;
        totalEarned[user] += amount;
    }

    function earnPoints() external payable {
        require(msg.value > 0, "Send ETH to earn");
        uint256 earned = msg.value / 1e14; // 1 point per 0.0001 ETH
        points[msg.sender] += earned;
        totalEarned[msg.sender] += earned;
        payable(admin).transfer(msg.value);
    }

    function redeem(uint256 rewardId) external {
        Reward storage r = rewards[rewardId];
        require(r.active, "Not active");
        require(points[msg.sender] >= r.pointsCost, "Insufficient points");
        points[msg.sender] -= r.pointsCost;
        r.totalRedeemed++;
        redeemedRewards[msg.sender].push(rewardId);
    }

    function getReward(uint256 id) external view returns (Reward memory) { return rewards[id]; }
    function getMyRedeemed() external view returns (uint256[] memory) { return redeemedRewards[msg.sender]; }
    function getLeaderboard(address[] calldata users) external view returns (address[] memory, uint256[] memory) {
        uint256[] memory pts = new uint256[](users.length);
        for (uint256 i = 0; i < users.length; i++) pts[i] = totalEarned[users[i]];
        return (users, pts);
    }
    function totalRewards() external view returns (uint256) { return rewards.length; }
}
