def attest(receipt):
    return receipt.get("revenue", 0) >= 0
