// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "./interfaces/IQorePQC.sol";

/// @notice Small, reusable guard around QoreChain's ML-DSA-87 EVM precompiles.
/// @dev Deploy only on networks where governance has activated 0x0A01 and 0x0A02.
contract PQCVerifier {
    IQorePQC public constant PQC_VERIFY = IQorePQC(0x0000000000000000000000000000000000000a01);
    IQorePQC public constant PQC_STATUS = IQorePQC(0x0000000000000000000000000000000000000a02);

    error PrecompileUnavailable();
    error InvalidPQCSignature();
    error PQCKeyNotRegistered();
    error PQCProofOfPossessionMissing();

    function verify(bytes calldata publicKey, bytes calldata signature, bytes calldata message)
        external view returns (bool valid)
    {
        (bool ok, bytes memory result) = address(PQC_VERIFY).staticcall(
            abi.encodeWithSelector(IQorePQC.pqcVerify.selector, publicKey, signature, message)
        );
        if (!ok || result.length < 32) revert PrecompileUnavailable();
        valid = abi.decode(result, (bool));
        if (!valid) revert InvalidPQCSignature();
    }

    function keyStatus(address account)
        public view returns (bool registered, uint8 algorithmId, bytes memory publicKey, bool possessionProven)
    {
        (bool ok, bytes memory result) = address(PQC_STATUS).staticcall(
            abi.encodeWithSelector(IQorePQC.pqcKeyStatus.selector, account)
        );
        // A disabled precompile succeeds with empty bytes; require the complete
        // four-field tuple, including its dynamic public-key field.
        if (!ok || result.length < 160) revert PrecompileUnavailable();
        return abi.decode(result, (bool, uint8, bytes, bool));
    }

    function requireRegisteredPQCKey(address account) external view {
        (bool registered,,, bool possessionProven) = keyStatus(account);
        if (!registered) revert PQCKeyNotRegistered();
        if (!possessionProven) revert PQCProofOfPossessionMissing();
    }
}
