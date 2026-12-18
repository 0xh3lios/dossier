// The caller who stops the feed and the account reading it may differ.
// Compare the two public getter results. Neither quote has to be valid.
methods {
    function stopped() external returns (uint256) envfree;
    function wards(address) external returns (uint256) envfree;
    function bud(address) external returns (uint256) envfree;
}

rule stopAuthority() {
    env actor;
    uint256 initial = stopped();
    bool permitted = actor.msg.value == 0 && wards(actor.msg.sender) == 1;
    stop@withrevert(actor);
    bool failed = lastReverted;
    assert failed == !permitted;
    assert failed => stopped() == initial;
    assert !failed => stopped() == 1;
}

rule quotesAfterStop() {
    env ward;
    env reader;
    require ward.msg.value == 0 && wards(ward.msg.sender) == 1;
    require reader.msg.value == 0 && bud(reader.msg.sender) == 1;
    bytes32 current; bool valid;
    bytes32 staged; bool ready;
    current, valid = peek(reader);
    staged, ready = peep(reader);
    stop@withrevert(ward);
    bool failed = lastReverted;
    assert !failed && stopped() == 1;
    assert bud(reader.msg.sender) == 1;
    bytes32 nowCurrent; bool stillValid;
    bytes32 nowStaged; bool stillReady;
    nowCurrent, stillValid = peek@withrevert(reader);
    bool noCurrent = lastReverted;
    nowStaged, stillReady = peep@withrevert(reader);
    bool noStaged = lastReverted;
    assert !noCurrent && !noStaged;
    assert !noCurrent => nowCurrent == current && stillValid == valid;
    assert !noStaged => nowStaged == staged && stillReady == ready;
}

// void is a CVL keyword. Select the Solidity function by bytes4(keccak256("void()")).
rule quotesAfterVoid(method clear) filtered { clear -> clear.selector == 0xac4c25b2 } {
    env ward;
    env reader;
    require ward.msg.value == 0 && wards(ward.msg.sender) == 1;
    require reader.msg.value == 0 && bud(reader.msg.sender) == 1;
    calldataarg args;
    clear@withrevert(ward, args);
    bool failed = lastReverted;
    assert !failed && stopped() == 1;
    bytes32 current; bool valid;
    bytes32 staged; bool ready;
    current, valid = peek@withrevert(reader);
    bool noCurrent = lastReverted;
    staged, ready = peep@withrevert(reader);
    bool noStaged = lastReverted;
    assert !noCurrent && !noStaged;
    assert !noCurrent => current == to_bytes32(0) && !valid;
    assert !noStaged => staged == to_bytes32(0) && !ready;
}
