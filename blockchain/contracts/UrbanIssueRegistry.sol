// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/**
 * @title UrbanIssueRegistry
 * @notice Registre de signalements urbains pour un projet pédagogique Smart City.
 * @dev Ne stocker ici que des informations fictives et non sensibles.
 */
contract UrbanIssueRegistry {
    enum Status { Reported, Assigned, InProgress, Resolved, Closed }
    enum ActionType { Created, Assigned, StatusUpdated, CommentAdded }

    struct Issue {
        string issueId;
        string issueType;
        string location;
        string description;
        string reportDate;
        string priority;
        string reportedBy;
        string assignedTo;
        Status status;
        address creator;
        uint256 createdAt;
        uint256 updatedAt;
    }

    struct Action {
        ActionType actionType;
        Status fromStatus;
        Status toStatus;
        string team;
        string comment;
        address actor;
        uint256 timestamp;
    }

    address public immutable owner;
    mapping(address => bool) public municipalAgents;
    Issue[] private issues;
    mapping(string => uint256) private indexPlusOne;
    mapping(string => Action[]) private histories;

    event IssueCreated(string indexed issueId, address indexed creator, uint256 timestamp);
    event TeamAssigned(string indexed issueId, string team, address indexed actor, uint256 timestamp);
    event StatusChanged(string indexed issueId, Status previousStatus, Status newStatus, address indexed actor, string comment);
    event InterventionCommentAdded(string indexed issueId, address indexed actor, string comment);
    event MunicipalAgentUpdated(address indexed agent, bool authorized);

    modifier onlyOwner() {
        require(msg.sender == owner, "Owner only");
        _;
    }

    modifier onlyMunicipality() {
        require(municipalAgents[msg.sender], "Municipality only");
        _;
    }

    modifier issueExists(string memory issueId) {
        require(indexPlusOne[issueId] != 0, "Issue not found");
        _;
    }

    constructor() {
        owner = msg.sender;
        municipalAgents[msg.sender] = true;
        emit MunicipalAgentUpdated(msg.sender, true);
    }

    function setMunicipalAgent(address agent, bool authorized) external onlyOwner {
        require(agent != address(0), "Invalid agent");
        municipalAgents[agent] = authorized;
        emit MunicipalAgentUpdated(agent, authorized);
    }

    function createIssue(
        string calldata issueId,
        string calldata issueType,
        string calldata location,
        string calldata description,
        string calldata reportDate,
        string calldata priority,
        string calldata reportedBy
    ) external {
        require(bytes(issueId).length > 0 && bytes(issueId).length <= 60, "Invalid ID");
        require(indexPlusOne[issueId] == 0, "Duplicate ID");
        require(bytes(issueType).length > 0 && bytes(issueType).length <= 80, "Invalid type");
        require(bytes(location).length > 0 && bytes(location).length <= 160, "Invalid location");
        require(bytes(description).length > 0 && bytes(description).length <= 500, "Invalid description");
        require(bytes(reportDate).length == 10, "Invalid date length");
        require(_isValidPriority(priority), "Invalid priority");
        require(bytes(reportedBy).length > 0 && bytes(reportedBy).length <= 80, "Invalid reporter");

        issues.push(Issue({
            issueId: issueId,
            issueType: issueType,
            location: location,
            description: description,
            reportDate: reportDate,
            priority: priority,
            reportedBy: reportedBy,
            assignedTo: "",
            status: Status.Reported,
            creator: msg.sender,
            createdAt: block.timestamp,
            updatedAt: block.timestamp
        }));
        indexPlusOne[issueId] = issues.length;
        _saveAction(issueId, ActionType.Created, Status.Reported, Status.Reported, "", "Signalement cree");
        emit IssueCreated(issueId, msg.sender, block.timestamp);
    }

    function assignIssue(string calldata issueId, string calldata team, string calldata comment)
        external onlyMunicipality issueExists(issueId)
    {
        require(bytes(team).length > 0 && bytes(team).length <= 80, "Invalid team");
        require(bytes(comment).length <= 500, "Comment too long");
        Issue storage issue = issues[indexPlusOne[issueId] - 1];
        require(issue.status == Status.Reported || issue.status == Status.Assigned ||
            issue.status == Status.InProgress, "Cannot assign in this status");

        Status previous = issue.status;
        issue.assignedTo = team;
        if (previous == Status.Reported) {
            issue.status = Status.Assigned;
        }
        issue.updatedAt = block.timestamp;
        _saveAction(issueId, ActionType.Assigned, previous, issue.status, team, comment);
        emit TeamAssigned(issueId, team, msg.sender, block.timestamp);
        if (previous != issue.status) {
            emit StatusChanged(issueId, previous, issue.status, msg.sender, comment);
        }
    }

    function updateStatus(string calldata issueId, Status nextStatus, string calldata comment)
        external onlyMunicipality issueExists(issueId)
    {
        require(bytes(comment).length > 0 && bytes(comment).length <= 500, "Comment required");
        Issue storage issue = issues[indexPlusOne[issueId] - 1];
        require(issue.status != Status.Closed, "Already closed");
        require(uint8(nextStatus) == uint8(issue.status) + 1, "Invalid status transition");
        require(nextStatus != Status.Assigned, "Assign a team first");
        require(bytes(issue.assignedTo).length > 0, "Team required");

        Status previous = issue.status;
        issue.status = nextStatus;
        issue.updatedAt = block.timestamp;
        _saveAction(issueId, ActionType.StatusUpdated, previous, nextStatus, issue.assignedTo, comment);
        emit StatusChanged(issueId, previous, nextStatus, msg.sender, comment);
    }

    function addInterventionComment(string calldata issueId, string calldata comment)
        external onlyMunicipality issueExists(issueId)
    {
        require(bytes(comment).length > 0 && bytes(comment).length <= 500, "Comment required");
        Issue storage issue = issues[indexPlusOne[issueId] - 1];
        require(issue.status != Status.Closed, "Already closed");
        issue.updatedAt = block.timestamp;
        _saveAction(issueId, ActionType.CommentAdded, issue.status, issue.status, issue.assignedTo, comment);
        emit InterventionCommentAdded(issueId, msg.sender, comment);
    }

    function getIssue(string calldata issueId) external view issueExists(issueId) returns (Issue memory) {
        return issues[indexPlusOne[issueId] - 1];
    }

    function getIssueCount() external view returns (uint256) {
        return issues.length;
    }

    /** @notice Lecture paginée pour éviter de récupérer toute la blockchain en une fois. */
    function getIssues(uint256 offset, uint256 limit) external view returns (Issue[] memory) {
        if (offset >= issues.length || limit == 0) return new Issue[](0);
        uint256 end = offset + limit;
        if (end > issues.length) end = issues.length;
        Issue[] memory result = new Issue[](end - offset);
        for (uint256 i = offset; i < end; i++) result[i - offset] = issues[i];
        return result;
    }

    function getHistory(string calldata issueId) external view issueExists(issueId) returns (Action[] memory) {
        return histories[issueId];
    }

    function _saveAction(
        string memory issueId, ActionType actionType, Status fromStatus, Status toStatus,
        string memory team, string memory comment
    ) private {
        histories[issueId].push(Action({
            actionType: actionType,
            fromStatus: fromStatus,
            toStatus: toStatus,
            team: team,
            comment: comment,
            actor: msg.sender,
            timestamp: block.timestamp
        }));
    }

    function _isValidPriority(string memory p) private pure returns (bool) {
        bytes32 h = keccak256(bytes(p));
        return h == keccak256("Low") || h == keccak256("Medium") ||
            h == keccak256("High") || h == keccak256("Critical");
    }
}
